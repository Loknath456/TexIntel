import { validateDataset, MAX_DATASET_BYTES } from '../_shared/dataset-validation.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Get auth header
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Verify user is admin
    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Check admin role
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle()

    const { data: profile, error: profileError } = await supabase
      .from('profiles').select('is_disabled').eq('user_id', user.id).maybeSingle()
    if (!roleData || profileError || !profile || profile.is_disabled !== false) {
      return new Response(
        JSON.stringify({ error: 'Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { action, datasetId, fileContent, fileType, fileName } = await req.json()

    if (action === 'validate') {
      // Validate dataset schema without processing
      console.log(`Validating ${fileType} dataset: ${fileName}`)
      
      const validationResult = validateDataset(fileContent, fileType)

      console.log(`Validation result: ${validationResult.valid}, errors: ${validationResult.errors.length}`)
      
      return new Response(
        JSON.stringify(validationResult),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (action === 'process') {
      // Process and update dataset
      console.log(`Processing dataset: ${datasetId}`)

      const { data: dataset, error: lookupError } = await supabase
        .from('datasets').select('id,type,file_path,status').eq('id', datasetId).single()
      if (lookupError || !dataset) throw new Error('Dataset not found')
      if (dataset.status === 'completed' || dataset.status === 'processing') {
        return new Response(JSON.stringify({ error: 'Dataset already processed or currently processing' }), {
          status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
      const { data: claimed, error: startError } = await supabase
        .from('datasets').update({ status: 'processing', error_message: null })
        .eq('id', datasetId).in('status', ['pending','failed']).select('id').maybeSingle()
      if (startError || !claimed) throw new Error('Unable to start dataset processing')
      try {
        const { data: file, error: downloadError } = await supabase.storage.from('datasets').download(dataset.file_path)
        if (downloadError || !file) throw new Error('Unable to download stored dataset')
        if (file.size > MAX_DATASET_BYTES) throw new Error('Stored dataset exceeds 5 MiB limit')
        const result = validateDataset(await file.text(), dataset.type)
        if (!result.valid) throw new Error(result.errors.join('; '))
        const { error: completeError } = await supabase.from('datasets')
          .update({ status: 'completed', processed_at: new Date().toISOString(), error_message: null })
          .eq('id', datasetId)
        if (completeError) throw completeError
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Dataset processing failed'
        const { error: markError } = await supabase.from('datasets')
          .update({ status: 'failed', error_message: message.slice(0, 1000) }).eq('id', datasetId)
        if (markError) console.error('Could not mark dataset failed', markError)
        throw new Error(message)
      }

      console.log(`Dataset ${datasetId} processed successfully`)

      return new Response(
        JSON.stringify({ success: true, message: 'Dataset processed successfully' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    return new Response(
      JSON.stringify({ error: 'Invalid action' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error processing dataset:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
