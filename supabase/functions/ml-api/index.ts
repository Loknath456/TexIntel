import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('FRONTEND_URL') ?? 'http://localhost:8080',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const authorization = req.headers.get('Authorization')
    if (!authorization) return respond({ error: 'Authentication required' }, 401)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, serviceKey)
    const { data: { user }, error: authError } = await supabase.auth.getUser(authorization.replace('Bearer ', ''))
    if (authError || !user) return respond({ error: 'Unauthorized' }, 401)

    const { data: profile, error: profileError } = await supabase.from('profiles')
      .select('is_approved,is_disabled').eq('user_id', user.id).maybeSingle()
    const { data: adminRole, error: roleError } = await supabase.from('user_roles')
      .select('role').eq('user_id', user.id).eq('role','admin').maybeSingle()
    if(profileError || roleError || !profile || profile.is_disabled !== false || (!profile.is_approved && !adminRole))
      return respond({ error: 'Account is not authorized' }, 403)
    const body = await req.json()
    if (!['predict', 'metrics'].includes(body.action)) return respond({ error: 'Invalid action' }, 400)
    if (body.action === 'metrics') {
      if (!adminRole) return respond({ error: 'Admin access required' }, 403)
    }

    if(body.action === 'predict') {
      if(typeof body.dataset_id !== 'string') return respond({error:'dataset_id is required'},400)
      const {data:dataset,error:datasetError}=await supabase.from('datasets').select('id')
        .eq('id',body.dataset_id).eq('status','completed').eq('type','price').maybeSingle()
      if(datasetError || !dataset) return respond({error:'Completed price dataset not found'},404)
    }
    const apiUrl = Deno.env.get('ML_API_URL')
    const apiToken = Deno.env.get('ML_API_TOKEN')
    if (!apiUrl || !apiToken) return respond({ error: 'ML service is not configured' }, 503)
    const endpoint = body.action === 'metrics' ? '/model-metrics' : '/predict'
    const mlResponse = await fetch(`${apiUrl.replace(/\/$/, '')}${endpoint}`, {
      method: body.action === 'metrics' ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
      ...(body.action === 'predict' ? { body: JSON.stringify({ material: body.material ?? null, dataset_id: body.dataset_id }) } : {}),
      signal: AbortSignal.timeout(20_000),
    })
    const content = await mlResponse.json().catch(() => ({ detail: 'ML service returned an invalid response' }))
    if (!mlResponse.ok) return respond({ error: content.detail ?? 'ML service request failed' }, mlResponse.status)
    return respond({ data: content }, 200)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'ML service request failed'
    return respond({ error: message }, 502)
  }
})

function respond(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}
