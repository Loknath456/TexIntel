import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve(process.argv[2]||'.');
const db=new PGlite();
let passed=0;
const admin='00000000-0000-4000-8000-000000000001', approved='00000000-0000-4000-8000-000000000002', pending='00000000-0000-4000-8000-000000000003', disabled='00000000-0000-4000-8000-000000000004';
async function rows(query){return (await db.query(query)).rows}
async function count(query,expected,label){assert.equal(Number((await rows(query))[0].n),expected,label);passed++;console.log('PASS',label)}
async function role(name,id){await db.exec("RESET ROLE; SELECT set_config('request.jwt.claim.sub','"+(id||"")+"',false); SET ROLE "+name)}
try {
  // Minimal Supabase schema fixture. The actual three original migrations and new migration are executed unmodified.
  await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
  CREATE SCHEMA auth; CREATE SCHEMA storage;
  CREATE TABLE auth.users(id uuid PRIMARY KEY,email text, raw_user_meta_data jsonb);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean);
  CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
  ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
  GRANT USAGE ON SCHEMA public,auth,storage TO anon,authenticated,service_role;
  GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated,service_role;
  GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO anon,authenticated,service_role;
  `);
  const migrations=path.join(root,'supabase/migrations');
  for(const file of readdirSync(migrations).sort()) await db.exec(readFileSync(path.join(migrations,file),'utf8'));
  await db.exec("GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO anon,authenticated,service_role");
  for(const id of [admin,approved,pending,disabled]) await db.query("INSERT INTO auth.users VALUES($1,$2,'{}')",[id,id+'@example.test']);
  await count('SELECT count(*) n FROM public.profiles',4,'signup trigger creates four profiles');
  await count('SELECT count(*) n FROM public.user_roles',4,'signup trigger creates default roles');
  await db.exec(`INSERT INTO public.user_roles(user_id,role) VALUES('${admin}','admin');
    UPDATE public.profiles SET is_approved=true WHERE user_id IN ('${approved}','${disabled}');
    UPDATE public.profiles SET is_disabled=true WHERE user_id='${disabled}';
    INSERT INTO public.datasets(name,type,file_path,status) VALUES('Completed','price','price/complete.csv','completed'),('Pending','price','price/pending.csv','pending');
    INSERT INTO storage.objects(bucket_id,name) VALUES('datasets','price/complete.csv'),('datasets','price/pending.csv'),('datasets','price/orphan.csv');`);
  for(const [name,id,datasets,files,profiles,roles] of [
    ['anon',null,0,0,0,0],['authenticated',pending,0,0,1,0],['authenticated',disabled,0,0,1,0],
    ['authenticated',approved,1,1,1,0],['authenticated',admin,2,3,4,5]]) {
    await role(name,id);
    const who=id===admin?'admin':id===approved?'approved':id===pending?'pending':id===disabled?'disabled':'anonymous';
    await count('SELECT count(*) n FROM public.datasets',datasets,who+' dataset access');
    await count('SELECT count(*) n FROM storage.objects',files,who+' storage access');
    await count('SELECT count(*) n FROM public.profiles',profiles,who+' profile access');
    await count('SELECT count(*) n FROM public.user_roles',roles,who+' role access');
  }
  await role('authenticated',pending);
  await count(`WITH updated AS (UPDATE public.profiles SET is_approved=true WHERE user_id='${pending}' RETURNING *) SELECT count(*) n FROM updated`,0,'regular user cannot approve self');
  await assert.rejects(db.exec(`SELECT public.set_user_role_atomic('${pending}','admin')`));passed++;console.log('PASS regular user cannot invoke service role RPC');
  await role('service_role',null);
  await db.exec(`SELECT public.set_user_role_atomic('${pending}','admin')`);
  await count(`SELECT count(*) n FROM public.user_roles WHERE user_id='${pending}' AND role='admin'`,1,'service role atomic promotion');
  await count(`SELECT count(*) n FROM public.user_roles WHERE user_id='${pending}'`,1,'role replacement leaves one role');
  await db.exec(`SELECT public.set_user_role_atomic('${pending}','user')`);
  await count(`SELECT count(*) n FROM public.user_roles WHERE user_id='${pending}' AND role='user'`,1,'service role atomic demotion');
  await db.exec('RESET ROLE; UPDATE public.profiles SET is_disabled=true WHERE user_id = \''+admin+'\'');
  await role('authenticated',admin);
  await count('SELECT count(*) n FROM public.datasets',0,'disabled admin cannot see datasets');
  await count('SELECT count(*) n FROM storage.objects',0,'disabled admin cannot read storage');
  await count('SELECT count(*) n FROM public.user_roles',0,'disabled admin cannot manage roles');
  console.log(JSON.stringify({passed,failures:0,environment:'isolated PostgreSQL (PGlite), Supabase schema fixture'}));
} finally {await db.close()}
