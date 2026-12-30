import fs from "node:fs";
import path from "node:path";
import {spawn} from "node:child_process";
import assert from "node:assert/strict";
const {chromium:pw}=await import(process.env.PLAYWRIGHT_MODULE || "playwright-core");
const chromium=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?null:(await import(process.env.CHROMIUM_MODULE||"@sparticuz/chromium")).default;
const root=path.resolve(process.argv[2]||".");
const front="http://127.0.0.1:4176",api="http://127.0.0.1:8008";
const env=Object.fromEntries(fs.readFileSync(path.join(root,".env"),"utf8").trim().split(/\r?\n/).filter(l=>l.includes("=")).map(l=>{const i=l.indexOf("=");return [l.slice(0,i),l.slice(i+1).replace(/^["']|["']$/g,"")]}));
const reference=new URL(env.VITE_SUPABASE_URL).hostname.split(".")[0],key="sb-"+reference+"-auth-token";
const encode=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
const expires=Math.floor(Date.now()/1000)+3600;
const user={id:"00000000-0000-4000-8000-000000000001",aud:"authenticated",role:"authenticated",email:"fixture@example.test",app_metadata:{},user_metadata:{}};
const session={user,access_token:encode({alg:"HS256"})+"."+encode({sub:user.id,exp:expires,role:"authenticated"})+".test",expires_at:expires,refresh_token:"fixture",token_type:"bearer"};
const vite=spawn(process.execPath,[path.join(root,"node_modules/vite/bin/vite.js"),"--host","127.0.0.1","--port","4176","--strictPort"],{cwd:root,env:{...process.env,VITE_FORECAST_API_URL:api},stdio:"ignore"});
const python=spawn(process.env.PYTHON||"python",["-m","uvicorn","app.main:app","--host","127.0.0.1","--port","8008"],{cwd:path.join(root,"ml-service"),env:{...process.env,CORS_ORIGINS:front},stdio:"ignore"});
let browser;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function ready(url){for(let i=0;i<60;i++){try{if((await fetch(url)).ok)return;}catch{}await wait(250);}throw Error("Server unavailable "+url)}
try{
 await Promise.all([ready(front),ready(api+"/health")]);
 browser=await pw.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||await chromium.executablePath(),args:chromium?chromium.args:["--no-sandbox"],headless:true});
 const context=await browser.newContext({viewport:{width:1280,height:900}});
 let requestCount=0,blockApi=false;
 await context.route("**/*",async r=>{
  const url=r.request().url();
  if(url.startsWith(front))return r.continue();
  if(url.startsWith(api)){requestCount++;return blockApi?r.abort():r.continue();}
  if(!url.startsWith(env.VITE_SUPABASE_URL))return r.abort();
  const headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,POST,OPTIONS","content-type":"application/json"};
  if(r.request().method()==="OPTIONS")return r.fulfill({status:200,headers,body:""});
  const json=url.includes("/profiles")?{is_approved:true,is_disabled:false}:url.includes("/user_roles")?{role:"admin"}:url.includes("/auth/v1/user")?user:{};
  return r.fulfill({status:200,headers,json});
 });
 if(context.routeWebSocket)await context.routeWebSocket("**/realtime/**",ws=>ws.close());
 const page=await context.newPage();
 await page.goto(front+"/predictions?source=archive");
 await page.evaluate(([key,session])=>localStorage.setItem(key,JSON.stringify(session)),[key,session]);await page.reload();
 await page.getByText("Python API · verified release artifact",{exact:true}).waitFor({timeout:20000});
 assert(requestCount>0);
 await page.getByRole("heading",{name:"Model evaluation"}).waitFor();
 blockApi=true;
 await page.getByRole("button",{name:"Refresh forecasts"}).click();
 await page.getByText("API unavailable or version mismatch · bundled trained results",{exact:true}).waitFor();
 await page.getByRole("heading",{name:"Model evaluation"}).waitFor();
 console.log("PASS: actual local Python HTTP artifact reached browser; unavailable API fallback preserved evaluated output; Supabase mocked.");
}finally{if(browser)await browser.close();vite.kill();python.kill();}
