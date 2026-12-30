// Non-destructive connection probe. Never logs the URL, key, records or user details.
import fs from 'node:fs';
const env=Object.fromEntries(fs.readFileSync('.env','utf8').split(/\r?\n/).filter(l=>l.includes('=')).map(l=>{const i=l.indexOf('=');return [l.slice(0,i),l.slice(i+1).trim().replace(/^["']|["']$/g,'')]}));
const base=env.VITE_SUPABASE_URL?.replace(/\/$/,'');
const key=env.VITE_SUPABASE_PUBLISHABLE_KEY;
if(!base||!key)throw new Error('Missing Supabase public configuration');
const tasks=[
 ['Auth settings','/auth/v1/settings','GET'],
 ...['profiles','user_roles','datasets','processing_jobs'].map(t=>[t,'/rest/v1/'+t+'?select=id&limit=1','GET']),
 ['Dataset storage bucket','/storage/v1/bucket/datasets','GET'],
 ...['admin-users','admin-workflow','process-dataset','ml-api'].map(f=>[f,'/functions/v1/'+f,'POST']),
];
const results=await Promise.all(tasks.map(async ([name,path,method])=>{
 try {
  const r=await fetch(base+path,{method,headers:{apikey:key,'Content-Type':'application/json'},...(method==='POST'?{body:'{}'}:{}),signal:AbortSignal.timeout(12000)});
  return {name,status:r.status,emptyRows:r.ok&&path.startsWith('/rest/')?(await r.text()).trim()==='[]':undefined};
 } catch {return {name,status:'unreachable'};}
}));
console.table(results);
