import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Exercise extension-only controls against an in-memory WebExtension API. No real host
// permissions, sharing approvals, uploads, updates or clipboard writes are performed.
export async function checkBrowserControls(browser,dir) {
  const page=await browser.newPage({viewport:{width:380,height:760}});
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",r=>{
    const name=new URL(r.request().url()).pathname.slice(1);
    if (!["browser-popup.html","browser-popup.js","options.html","options.js"].includes(name)) return r.abort();
    return r.fulfill({contentType:name.endsWith(".js")?"text/javascript":"text/html",body:readFileSync(join("extension",name))});
  });
  await page.addInitScript(()=>{
    const fixture=window.fixture={permissions:0,shared:0,decisions:[],stored:{},state:{state:"pending",requestId:"share-1",requester:"Example task"}};
    const api={
      tabs:{query:async()=>[{id:7}]},
      storage:{local:{
        get:async()=>fixture.stored,
        set:async value=>Object.assign(fixture.stored,value),
      }},
      permissions:{
        request:async()=>{fixture.permissions++;return !fixture.decline;},
        remove:async()=>true,
      },
      runtime:{
        id:"sample-extension",
        getManifest:()=>({version:"1.0.0"}),
        openOptionsPage:async()=>{fixture.options=true},
        async sendMessage(m) {
          if(m.browserSharing==="share"){
            fixture.shared++;
            await new Promise(r=>setTimeout(r,160));
            fixture.state={state:"shared",origin:"https://plus.test",click:{id:"sample",label:"Open example"}};
          } else if(m.browserSharing==="decide"){
            fixture.decisions.push(m.decision+"/"+m.actionId);
            fixture.state={state:"shared",origin:"https://plus.test"};
          } else if(m.browserSharing==="stop")fixture.state={state:"ready"};
          return fixture.state;
        },
      },
    };
    for(const key of ["chrome","browser"])Object.defineProperty(window,key,{configurable:true,value:api});
    Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{fixture.copy=text}}});
  });
  const q=selector=>page.locator(selector);
  await page.goto("https://extension.test/browser-popup.html");
  await q("#share").waitFor();await q("#share").click();
  await q("#share").evaluate(el=>el.click());
  await q("#deny").waitFor();
  assert.equal(await page.evaluate(()=>fixture.shared),1);
  await page.screenshot({path:join(dir,"browser-sharing.png")});
  await q("#deny").click();await q("#deny").waitFor({state:"hidden"});
  assert.deepEqual(await page.evaluate(()=>fixture.decisions),["deny/sample"]);
  await q("#stop").click();await q("#stop").waitFor({state:"hidden"});
  await q("#copy").click();assert.equal(await page.evaluate(()=>fixture.copy),"sample-extension");
  await q("#options").click();assert.ok(await page.evaluate(()=>fixture.options));
  await page.goto("https://extension.test/options.html");
  await q("#origin").fill("file:///example");await q("#add button").click();
  assert.equal(await page.evaluate(()=>fixture.permissions),0);
  await page.evaluate(()=>fixture.decline=true);
  await q("#origin").fill("localhost:3773");await q("#add button").click();
  assert.match(await q("#status").textContent(),/not granted/);
  await page.evaluate(()=>fixture.decline=false);
  await q("#add button").click();await q("#list code").waitFor();
  assert.equal(await q("#list code").textContent(),"http://localhost/*");
  await q("#origin").fill("http://localhost:3774");await page.keyboard.press("Enter");
  assert.equal(await q("#list li").count(),1);
  assert.match(await q("#status").textContent(),/Already added/);
  await page.screenshot({path:join(dir,"browser-options.png")});
  await q("#list button").click();
  await q("#list li").waitFor({state:"detached"});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),380);
  assert.deepEqual(errors,[]);
  await page.context().close();
  console.log("Extension popup and settings passed");
}
