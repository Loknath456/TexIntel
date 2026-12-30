const {chromium:pw}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const chromium=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?null:(await import(process.env.CHROMIUM_MODULE || '@sparticuz/chromium')).default;
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
const project = path.resolve(process.argv[2] || '.');
const output = process.argv[3] || path.join(project,'ui-test-output');
fs.mkdirSync(output,{recursive:true});
const base='http://127.0.0.1:4175';
const env=Object.fromEntries(fs.readFileSync(path.join(project,'.env'),'utf8').trim().split(/\r?\n/).filter(l=>l.includes('=')).map(l=>{const i=l.indexOf('=');return [l.slice(0,i),l.slice(i+1).replace(/^["']|["']$/g,'')]}));
const ref=new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0];
const key='sb-'+ref+'-auth-token';
const server=spawn(process.execPath,[path.join(project,'node_modules/vite/bin/vite.js'),'preview','--host','127.0.0.1','--port','4175'],{cwd:project,stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const timestamp=Math.floor(Date.now()/1000);
const user={id:"00000000-0000-4000-8000-000000000001",aud:"authenticated",role:"authenticated",email:"admin@example.test", app_metadata:{provider:"email",providers:["email"]},user_metadata:{full_name:"Demo Admin"},created_at:"2026-10-01T00:00:00Z"};
const session={access_token:b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:user.id,role:'authenticated',exp:timestamp+3600,aud:'authenticated'})+'.test',token_type:'bearer',expires_in:3600,expires_at:timestamp+3600,refresh_token:'mock-refresh',user};
const dataset={id:"fixture",name:"sample-market-prices.csv",type:"price",status:"completed",file_path:"price/sample.csv",created_at:"2026-12-01T00:00:00Z",processed_at:"2026-12-01T00:00:00Z",provenance:"demo",file_size:64000};
const csv="date,material,price,predicted\n"+["cotton","yarn","fabric","polyester","silk"].flatMap((m,i)=>Array.from({length:31},(_,d)=>`2026-10-${String(d+1).padStart(2,'0')},${m},${((i+1)*125+d*2.7+Math.sin(d)*9).toFixed(2)},${((i+1)*125+d*2.7+7).toFixed(2)}`)).join('\n');
const sampleUser={...user,id:"mock-profile",user_id:user.id,full_name:"Demo Administrator",role:"admin",is_approved:true,is_disabled:false};
const fixtures={users:[sampleUser,{...sampleUser,id:"other-profile",user_id:"other",full_name:"A long sample user name for layout testing",email:"example.long.development.account@example.test",role:"user",is_approved:false}],stats:{totalUsers:27,activeUsers:23,pendingApprovals:4,datasetsProcessed:12,jobsToday:3},datasets:[dataset,{...dataset,id:"another",name:"very-long-historical-textile-dataset-name-with-extension-for-responsive-testing.csv",status:"pending"}],jobs:[{id:"job",job_type:"reprocess_data",status:"completed",created_at:"2026-12-01T00:00:00Z"}]};
let browser;
let assertions=0;
const failures=[];
let mockRequests=0;
let failProcessing=false;
let disabledAdmin=false;
let officialUpload=false;
let notApproved=false;
let nonAdmin=false;
const officialCSV=fs.readFileSync(path.join(project,"data/textile_historical_prices.csv"),"utf8");
function check(cond,label){assertions++;if(!cond){failures.push(label);console.error("FAIL",label);}}
try{
 await delay(1000);
 browser=await pw.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || await chromium.executablePath(),args:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? ['--no-sandbox','--disable-dev-shm-usage'] : chromium.args,headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900},locale:'en-IN',reducedMotion:'reduce'});
 // All traffic to Supabase intercepted; no authenticated requests or changes to live database.
 await context.route('**/*',async r=>{
  const url=r.request().url();
  if(url.startsWith(base))return r.continue();
  if(!url.startsWith(env.VITE_SUPABASE_URL))return r.abort();
  mockRequests++;
  const req=r.request(),headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS,PATCH,DELETE','content-type':'application/json'};
  if(req.method()==='OPTIONS')return r.fulfill({status:200,headers,body:''});
  let json={};
  if(url.includes('/rest/v1/datasets'))json=req.method()==='POST'?{...dataset,status:'pending'}:[officialUpload?{...dataset,name:'textile_historical_prices.csv',provenance:'real'}:dataset];
  else if(url.includes('/storage/v1/object/')&&req.method()==='GET')return r.fulfill({status:200,headers:{...headers,'content-type':'text/csv'},body:officialUpload?officialCSV:csv});
  else if(url.includes('/rest/v1/user_roles'))json=nonAdmin?null:{role:'admin'};
  else if(url.includes('/rest/v1/profiles'))json={is_disabled:disabledAdmin,is_approved:!notApproved};
  else if(url.includes('/auth/v1/user'))json=user;
  else if(url.includes('/auth/v1/token'))json=session;
  else if(url.includes('/functions/v1/')){
   const body=req.postDataJSON()||{};
   if(body.action==='process'&&failProcessing)return r.fulfill({status:500,headers,json:{error:'Fixture processing failure'}});
   json=body.action==='list_users'?{users:fixtures.users}:body.action==='get_stats'?{stats:fixtures.stats}:body.action==='get_datasets'?{datasets:fixtures.datasets}:body.action==='get_jobs'?{jobs:fixtures.jobs}:body.action==='validate'?{valid:true,count:31,errors:[]}:{success:true,message:'Demo action complete'};
  }
  return r.fulfill({status:200,headers,json});
 });
 if(context.routeWebSocket) await context.routeWebSocket('**/realtime/**',ws=>ws.close());
 const page=await context.newPage();
 page.on('pageerror',e=>failures.push("Uncaught JavaScript: "+e.message));
 async function go(route,admin=false,theme='light'){
   await page.goto(base+route);
   await page.evaluate(([key,session,admin,theme])=>{localStorage.setItem('theme',theme);if(admin||['/dashboard','/analysis','/predictions'].includes(location.pathname))localStorage.setItem(key,JSON.stringify(session));else localStorage.removeItem(key)},[key,session,admin,theme]);
   await page.reload();
   await page.locator('h1').waitFor({state:'visible',timeout:8000});
   if(route==='/dashboard')await page.getByText('Cotton price',{exact:true}).waitFor({timeout:8000});
   if(route==='/analysis')await page.getByText('Statistical overview',{exact:true}).waitFor({timeout:8000});
   if(route==='/predictions')await page.getByText('Material outlook',{exact:true}).waitFor({timeout:8000});
   if(route==='/admin'&&admin)await page.getByText('User Management',{exact:true}).waitFor({timeout:8000});
   await delay(100);
 }
 const routes=['/','/auth','/dashboard','/analysis','/predictions','/news','/admin','/missing'];
 for(const width of [320,390,768,1024,1440,1920]){
  await page.setViewportSize({width,height:width<640?844:900});
  for(const route of routes){
   await go(route,route==='/admin');
   const metrics=await page.evaluate(()=>{
     const sw=document.documentElement.scrollWidth,w=innerWidth;
     const side=document.querySelector('.desktop-sidebar'),main=document.querySelector('.workspace');
     const overlap=side&&main&&getComputedStyle(side).display!=='none' ? side.getBoundingClientRect().right-main.getBoundingClientRect().left : 0;
     const checks=[...document.querySelectorAll('main .panel, main .page-header, main .recharts-responsive-container, header')].filter(el=>el.getBoundingClientRect().width>0).map(el=>{const r=el.getBoundingClientRect();return {name:el.className?.toString().slice(0,60),left:r.left,right:r.right}}).filter(r=>r.left< -1||r.right>w+1);
     return {sw,w,overlap,checks};
   });
   check(metrics.sw<=width+1,`${width} ${route} document overflow ${metrics.sw}`);
   check(metrics.overlap<=1,`${width} ${route} sidebar overlap ${metrics.overlap}`);
   check(!metrics.checks.length,`${width} ${route} panels outside viewport ${JSON.stringify(metrics.checks)}`);
   if([390,1440].includes(width))await page.screenshot({path:path.join(output,`${width}-${route==='/'?'home':route.slice(1)}.png`),fullPage:true});
   console.log('LAYOUT',width,route,'overflow',metrics.sw-width,'overlap',metrics.overlap);
  }
 }
 // Verify all screens render without page overflow in dark mode at phone and desktop widths.
 for(const width of [390,1440]){
  await page.setViewportSize({width,height:900});
  for(const route of routes){
   await go(route,route==='/admin','dark');
   check(await page.locator('html').evaluate(e=>e.classList.contains('dark')),`dark theme ${width} ${route}`);
   check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`dark overflow ${width} ${route}`);
  }
 }
 // interaction checks
 await page.setViewportSize({width:390,height:844});await go('/dashboard');
 await page.getByRole('button',{name:'Open navigation'}).click();await page.getByRole('dialog').waitFor();check(await page.getByRole('dialog').isVisible(),'mobile drawer opens');
 await page.getByRole('dialog').getByRole('link',{name:'Price Analysis'}).click();
 await page.getByRole('heading',{name:'Price analysis',exact:true}).waitFor();check(!(await page.getByRole('dialog').count()),'drawer closes after navigation');
 await page.getByRole('button',{name:'Yarn',exact:true}).click();check(await page.getByRole('heading',{name:'Yarn price history'}).isVisible(),'material switching');
 await page.getByRole('button',{name:'1M',exact:true}).click();check(await page.getByRole('button',{name:'1M',exact:true}).getAttribute('aria-pressed')==='true','period selection');
 await page.getByRole('button',{name:'Switch to dark mode'}).click();check(await page.locator('html').evaluate(e=>e.classList.contains('dark')),'dark theme applied');await page.screenshot({path:path.join(output,'390-analysis-dark.png'),fullPage:true});
 await page.reload();check(await page.locator('html').evaluate(e=>e.classList.contains('dark')),'theme persists');
 await go('/auth');await page.getByRole('button',{name:'Create an account'}).click();check(await page.getByLabel('Full name').isVisible(),'registration mode');
 await page.getByRole('button',{name:'Sign in',exact:true}).last().click();await page.getByRole('button',{name:'Forgot password?'}).click();check(await page.getByRole('heading',{name:'Reset your password'}).isVisible(),'forgot-password mode');
 await page.getByRole('button',{name:'Back to sign in'}).click();await page.getByRole('button',{name:'Show password'}).click();check(await page.getByLabel('Password',{exact:true}).getAttribute('type')==='text','password visibility switch');
 await go('/news');await page.getByRole('button',{name:'Cotton',exact:true}).click();check(await page.getByText('1 articles · Sample content').isVisible(),'news category filtering');
 await page.getByLabel('Search news').fill('no match not a headline');check(await page.getByText('No matching articles').isVisible(),'news search empty state');await page.getByRole('button',{name:'Clear filters'}).click();check(await page.getByText('6 articles · Sample content').isVisible(),'news clear filters');
 await go('/admin',true);await page.getByRole('button',{name:'Upload Dataset',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.waitFor();check(await dialog.getByLabel('File',{exact:true}).isVisible(),'admin upload dialog');
 check(await dialog.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight}),'admin upload dialog fits mobile');
 await page.screenshot({path:path.join(output,'390-admin-upload.png')});await dialog.getByRole('button',{name:'Close'}).click();
 await page.getByRole('button',{name:'Manage',exact:true}).first().click();check(await page.getByRole('dialog').getByRole('heading',{name:'Manage User'}).isVisible(),'manage user dialog');await page.getByRole('dialog').getByRole('button',{name:'Close'}).click();
 await go('/admin');check(await page.getByRole('heading',{name:'Access denied'}).isVisible(),'admin denies unauthenticated user');
 await page.setViewportSize({width:1440,height:900});await go('/dashboard');await page.getByRole('button',{name:'Collapse sidebar'}).click();
 await page.waitForFunction(()=>Math.round(document.querySelector('.desktop-sidebar').getBoundingClientRect().width)===72);check(await page.locator('.desktop-sidebar').evaluate(e=>Math.round(e.getBoundingClientRect().width))===72,'desktop collapses to 72px');
 check(await page.evaluate(()=>document.querySelector('.desktop-sidebar').getBoundingClientRect().right<=document.querySelector('.workspace').getBoundingClientRect().left+1),'desktop collapsed no overlap');
 await page.getByRole('button',{name:'Expand sidebar'}).click();await page.waitForFunction(()=>Math.round(document.querySelector('.desktop-sidebar').getBoundingClientRect().width)===240);check(await page.locator('.desktop-sidebar').evaluate(e=>Math.round(e.getBoundingClientRect().width))===240,'desktop expands to 240px');
 // Drawer closes on resize to desktop, including overlay and focus trap.
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Open navigation'}).click();
 await page.getByRole('dialog').waitFor();await page.setViewportSize({width:1440,height:900});
 await page.getByRole('dialog').waitFor({state:'detached'});check(!(await page.getByRole('dialog').count()),'mobile drawer closes automatically at desktop breakpoint');
 // Backend update regression checks, all requests remain mocked.
 await page.setViewportSize({width:390,height:844});
 await go('/admin',true);
 failProcessing=true;
 await page.getByRole('button',{name:'Upload Dataset',exact:true}).click();
 await page.locator('#dataset-file').setInputFiles({name:'fixture.csv',mimeType:'text/csv',buffer:Buffer.from('date,material,price\n2026-12-01,cotton,10')});
 await page.getByRole('button',{name:'Upload & Process'}).click();
 await page.getByText('Dataset uploaded, but processing failed. Check its status before retrying.').waitFor();
 check(await page.getByRole('dialog').isVisible(),'failed processing does not dismiss upload dialog');
 check(!(await page.getByText(/Dataset uploaded and processed:/).count()),'failed processing does not report success');
 failProcessing=false;
 disabledAdmin=true;
 await page.reload();
 await page.getByRole('heading',{name:'Access denied'}).waitFor();
 check(await page.getByRole('heading',{name:'Access denied'}).isVisible(),'disabled admin denied by UI');
 disabledAdmin=false;
 await page.evaluate(key=>localStorage.removeItem(key),key);
 await page.goto(base+'/dashboard');
 await page.getByText('Sign in to access market datasets.').waitFor();
 check(await page.getByRole('link',{name:'Sign in',exact:true}).isVisible(),'unauthenticated dataset view offers sign in');
 // Real source archive and authenticated upload integration (mock network only).
 await page.setViewportSize({width:390,height:844});await go('/dashboard');
 await page.getByRole('button',{name:'Official archive',exact:true}).click();
 await page.getByText('Indian cotton historical archive',{exact:false}).waitFor();
 check(await page.getByText('230',{exact:true}).isVisible(),'archive contains 230 observations');
 await page.screenshot({path:path.join(output,'390-archive-dashboard.png'),fullPage:true});
 for(const width of [320,768,1024,1440,1920]){
  await page.setViewportSize({width,height:900});
  await page.waitForTimeout(150);
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'archive dashboard fits '+width);
 }
 await page.screenshot({path:path.join(output,'1920-archive-dashboard.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});
 check(await page.getByText('Cotton lint · S-6 price',{exact:true}).isVisible(),'archive S-6 series displayed');
 check(await page.getByText('₹65,517.00',{exact:true}).isVisible(),'published May 2026 S-6 price displayed');
 check(await page.getByText('Latest observation: 2026-05',{exact:true}).isVisible(),'historical observation date displayed');
 check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'archive dashboard fits mobile');
 await page.getByRole('link',{name:'Explore analysis'}).click();
 await page.getByRole('button',{name:'Cotton lint · S-6',exact:true}).click();
 await page.getByText('Price unit:',{exact:false}).waitFor();
 check(await page.getByText('₹/candy',{exact:true}).isVisible(),'source price unit retained');
 check(await page.getByText('Source publications (6)').isVisible(),'six CCI publications linked');
 await page.getByRole('button',{name:'1M',exact:true}).click();
 check(await page.getByText('Observations in period',{exact:true}).locator('..').getByText('1',{exact:true}).isVisible(),'one-month filter contains one monthly observation');
 check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'archive analysis fits mobile');
 for(const width of [320,768,1024,1440,1920]){
  await page.setViewportSize({width,height:900});
  await page.waitForTimeout(150);
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'archive analysis fits '+width);
 }
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'Switch to dark mode'}).click();
 await page.waitForTimeout(250);
 check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'archive analysis fits mobile dark mode');
 await page.screenshot({path:path.join(output,'390-archive-analysis-dark.png'),fullPage:true});
 await page.getByRole('button',{name:'Switch to light mode'}).click();
 await page.goto(base+'/predictions?source=archive');
 await page.getByRole('heading',{name:'Model evaluation'}).waitFor();
 check(!(await page.getByText('Heuristic score:',{exact:false}).count()),'no fake daily forecasts for monthly archive');
 check(await page.getByText('Historical forecast origin: 2025-12').isVisible(),'historical forecast origin displayed');
 check(await page.getByText('Random Forest',{exact:true}).isVisible(),'selected random forest model displayed');
 await page.getByRole('button',{name:'Backtest',exact:true}).click();
 await page.getByRole('heading',{name:'Holdout actual vs predicted'}).waitFor();
 await page.getByRole('button',{name:'6M',exact:true}).click();
 check(await page.getByRole('button',{name:'6M',exact:true}).getAttribute('aria-pressed')==='true','forecast horizon switches');
 await page.getByLabel('Material outlook').selectOption('cotton-lint-s6');
 check(await page.getByText('Historical forecast origin: 2026-05').isVisible(),'S-6 correct latest month');
 check(await page.getByText('Last observed price (baseline)',{exact:true}).isVisible(),'S-6 baseline selected');
 for(const width of [320,390,768,1024,1440,1920]){
  await page.setViewportSize({width,height:900});await delay(300);
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'forecast fits '+width);
  if([390,1440].includes(width)){await page.evaluate(()=>window.scrollTo(0,0));await delay(200);await page.screenshot({path:path.join(output,width+'-phase7-forecast.png'),fullPage:true});}
 }
 await page.getByRole('button',{name:'Switch to dark mode'}).click();await delay(250);
 check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'forecast fits dark mode');
 await page.getByRole('button',{name:'Switch to light mode'}).click();
 await page.setViewportSize({width:1440,height:900});
 officialUpload=true;
 await page.goto(base+'/dashboard');
 await page.getByText('Cotton lint · S-6 price',{exact:true}).waitFor();
 check(await page.getByText('230',{exact:true}).isVisible(),'official CSV parsed through private upload path');
 check(await page.getByText('Uploader-declared real data',{exact:false}).isVisible(),'upload provenance labelled without false verification');
 check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'uploaded official dataset fits desktop');
 await page.goto(base+'/predictions');
 await page.getByRole('heading',{name:'Model evaluation'}).waitFor();
 check(await page.getByText('Uploader-declared real data',{exact:false}).isVisible(),'matching uploaded archive gets model');
 officialUpload=false;
 await page.reload();
 await page.getByRole('heading',{name:'No trained model for this series'}).waitFor();
 check(!(await page.getByRole('heading',{name:'Model evaluation'}).count()),'unrelated uploaded data cannot use archive model');
 disabledAdmin=true;
 await page.goto(base+'/dashboard?source=archive');
 await page.getByText('Your account is not eligible for market datasets.').waitFor();
 check(!(await page.getByText('Cotton lint · S-6 price',{exact:true}).count()),'disabled account denied archive view');
 disabledAdmin=false;notApproved=true;nonAdmin=true;
 await page.reload();await page.getByText('Your account is awaiting administrator approval.').waitFor();
 check(!(await page.getByText('Cotton lint · S-6 price',{exact:true}).count()),'unapproved regular user denied archive view');
 notApproved=false;nonAdmin=false;
 await page.evaluate(key=>localStorage.removeItem(key),key);
 await page.reload();await page.getByText('Sign in to access market datasets.').waitFor();
 check(!(await page.getByText('Cotton lint · S-6 price',{exact:true}).count()),'anonymous archive view requires sign in');
 console.log(JSON.stringify({assertions,failures,mockRequests,viewports:6,routes:8,darkLayoutChecks:16},null,2));
 if(failures.length)process.exitCode=1;
} catch(e){console.error(e);process.exitCode=1;}finally{if(browser)await browser.close();server.kill()}
