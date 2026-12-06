// Live protocol check only: empty JSON is rejected before username lookup/Auth.
// No account credentials, forms, notifications, or private data are used.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';

const failures=[];
for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]]){
 let browser;
 try{
  browser=await engine.launch({headless:true});
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage();
  const diagnostics=[];
  const safePath=value=>{try{const u=new URL(value);return u.origin+u.pathname;}catch{return 'invalid-url';}};
  page.on('pageerror',()=>diagnostics.push({type:'javascript-error'}));
  page.on('requestfailed',req=>diagnostics.push({type:'request-failed',url:safePath(req.url())}));
  page.on('response',res=>{if(new URL(res.url()).pathname.endsWith('/config.js'))diagnostics.push({type:'config-response',url:safePath(res.url()),status:res.status(),contentType:res.headers()['content-type']});});
  const response=await page.goto('https://gerami-website.pages.dev/intmed/',{waitUntil:'domcontentloaded',timeout:45000});
  assert.equal(response.status(),200);
  assert.equal(new URL(page.url()).origin,'https://gerami-website.pages.dev','Unexpected origin redirect');
  try{
   await page.waitForFunction(()=>typeof window.INTMED_CONFIG?.supabaseAnonKey==='string'&&window.INTMED_CONFIG.supabaseAnonKey.trim().length>0,null,{timeout:15000});
  }catch(error){
   const state=await page.evaluate(()=>({origin:location.origin,pathname:location.pathname,configExists:!!window.INTMED_CONFIG,keyExists:!!window.INTMED_CONFIG?.supabaseAnonKey,scripts:Array.from(document.scripts).filter(s=>s.src).map(s=>{const u=new URL(s.src);return u.origin+u.pathname;})}));
   console.error(JSON.stringify({browser:name,stage:'runtime-config-bootstrap',state,diagnostics},null,2));
   throw error;
  }
  const results=await page.evaluate(async()=>{
   const config=window.INTMED_CONFIG,results=[];
   for(const origin of ['https://api.drgerami-md.ir','https://upwbktvnybsjugdegjji.supabase.co']){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
    try{
     const response=await fetch(origin+'/functions/v1/intmed-login',{method:'POST',headers:{apikey:config.supabaseAnonKey,'Content-Type':'application/json'},body:'{}',signal:controller.signal});
     await response.text();results.push({host:new URL(origin).host,status:response.status});
    }finally{clearTimeout(timer);}
   }
   return results;
  });
  assert.equal(results.length,2);
  for(const result of results)assert.equal(result.status,401,name+' Pages.dev request must reach readable credential validation at '+result.host);
  console.log('PASS live '+name+' Pages.dev CORS: gateway and direct route return readable empty-request rejection; no credentials used.');
 }catch(error){failures.push(name);console.error(name+' failed: '+error.name);}
 finally{if(browser)await browser.close();}
}

assert.equal(failures.length,0,'Failed browser checks: '+failures.join(', '));
