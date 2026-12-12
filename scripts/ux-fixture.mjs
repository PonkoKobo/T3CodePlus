// Synthetic T3 controls. No account, workspace, system clipboard or network access.
export function fixture(desktop) {
  document.body.innerHTML = `<div id="root">
    <header data-workspace-titlebar-controls><button>Thread details</button></header>
    <main data-chat-column>
      <section id="chat"><h1>Review a screenshot</h1>
        <p>Check the launch checklist and leave feedback on the dashboard.</p>
        <button id="background">View attachment</button>
      </section>
      <div class="xterm" data-terminal>Terminal</div>
      <textarea id="other" placeholder="Notes"></textarea>
      <form data-chat-composer-form><div class="ProseMirror" role="textbox" contenteditable="true">Example draft</div></form>
    </main>
  </div>`;
  const style = document.createElement("style");
  style.textContent = `
    :root{color-scheme:dark;--background:#17181b;--popover:#212226;--foreground:#eff0f3;--muted-foreground:#a0a3aa;--border:#ffffff20;--accent:#ffffff0c;--primary:#6a9bf8;--primary-foreground:#101725;--font-sans:Arial,sans-serif;--ring:#83baff}
    :root.light{color-scheme:light;--background:#fafafa;--popover:white;--foreground:#20222a;--muted-foreground:#60646e;--border:#0002;--accent:#0000000b;--primary:#3260c8;--primary-foreground:white}
    *{box-sizing:border-box}body{margin:0;background:var(--background);color:var(--foreground);font:14px var(--font-sans);height:2300px}
    header{display:flex;align-items:center;justify-content:flex-end;padding:6px 16px;height:46px;border-bottom:1px solid var(--border)}
    #root > header > button:not([data-t3p-loaded]),#chat button,#other{font:inherit;padding:7px 10px;background:transparent;border:1px solid var(--border);border-radius:7px;color:inherit}
    main{width:min(90%,710px);margin:40px auto}
    #chat{padding:12px 0 26px;min-height:220px}
    #chat h1{font-size:22px;letter-spacing:-.6px}
    #chat p,.xterm{color:var(--muted-foreground)}
    #other,.xterm{margin-bottom:12px}
    .ProseMirror{padding:18px;border:1px solid var(--border);border-radius:16px}
    form{margin-top:130px}
    [data-model-picker-content]{position:fixed;bottom:12px;left:24px;width:320px;background:var(--popover);padding:16px}
    [hidden]{display:none!important}`;
  document.head.append(style);
  if (desktop) window.desktopBridge = { getUpdateState: () => ({ currentVersion: "0.1.15" }) };
  localStorage.setItem("t3p.project-list", JSON.stringify(["Amber", "Blue", "Cyan"].map((name,i) => ({key:String(i), name, pinned:true}))));
  const state = window.fixture = { picks: [], levels: [], nav: 0, delay: 0, count: 6, files: [], texts: [], pressed: 0 };
  window.addEventListener("popstate", () => state.nav++);
  document.querySelector("#background").onclick = () => state.pressed++;
  function fiber(el, props, handle) {
    el.__reactFiber$test = { memoizedProps:props, ref: { current:handle } };
  }
  const editor = document.querySelector(".ProseMirror");
  const names = ["GPT-6.2-Sol","GPT-6.2-Astra","GPT-6-Astra","Sonnet","Opus","Flash"];
  let selected = "model:5:codexslot2";
  const open = () => {
    const panel = document.createElement("div");
    panel.dataset.modelPickerContent = "";
    panel.innerHTML = `<div data-model-picker-provider="favorites"><button aria-pressed="true">Favorites</button></div>
      <div><input role="combobox"><div><div role="listbox">Native list</div></div></div>
      <div role="radiogroup"><button aria-checked="true" data-effort-row data-effort-level="low">Low</button>
      <button aria-checked="false" data-effort-row data-effort-level="high">High</button></div>`;
    if (state.fullEffort) {
      const group=panel.querySelector("[role=radiogroup]");
      group.replaceChildren(...["Low","Medium","High","Extra High","Max","Ultra","persistent"].map((level,i)=>{
        const row=document.createElement("button");
        row.setAttribute("aria-checked",String(i===2));
        row.dataset.effortLevel=level.toLowerCase();
        row.dataset.effortRow="";
        row.append(Object.assign(document.createElement("span"), {textContent:level}));
        return row;
      }));
    }
    panel.querySelectorAll("[data-effort-row]").forEach(el => el.onclick = () => state.levels.push(el.dataset.effortLevel));
    if (state.tiers) {
      const group = document.createElement("div");
      group.setAttribute("role", "radiogroup");
      group.setAttribute("aria-label", state.fastToggle ? "Fast mode" : "Service Tier");
      fiber(group, { traits: { instanceId: "test", model: selected } });
      fiber(panel.querySelector("[data-effort-row]"), { traits: {
        selectDescriptors: state.fastToggle ? [] : [{
          id:"serviceTier", label:"Service Tier", options:state.tiers.map(label=>({label})),
        }],
      }});
      for (const label of state.tiers) {
        const row = document.createElement("button");
        row.textContent = label;
        row.setAttribute("role", "radio");
        row.setAttribute("aria-checked", String(state.speed === label));
        row.disabled = label === state.blockedSpeed;
        row.onclick = () => { state.speed = label; state.changes++; };
        fiber(row, { label, checked: state.speed === label, onPick: row.onclick,
          speed: state.fastToggle ? label : undefined });
        group.append(row);
      }
      panel.append(group);
    }
    const providers = ["Codex", "Claude", "Gemini"];
    const models = new Map();
    const keys = [];
    for (let i=0;i<state.count;i++) {
      const id = providers[i<3 ? 0 : i<5 ? 1 : 2].toLowerCase();
      if (!models.has(id)) models.set(id, []);
      models.get(id).push({slug:"slot"+i, name:names[i] ?? "Favorite model number "+(i+1), isUnavailable:state.disabled===i});
      keys.push(`model:${id.length}:${id}slot${i}`);
    }
    fiber(panel.querySelector("input"), {
      environmentId: "fixture", modelOptionsByInstance:models, instanceEntries:providers.map(name=>({instanceId:name.toLowerCase(),displayName:name})),
      onInstanceModelChange(){}, virtualized:true, filter:null, filteredItems:keys, value:selected,
      onValueChange(key){state.picks.push(key); selected=key},
    });
    document.body.append(panel);
  };
  state.openPicker=open;
  const handle = {
    isModelPickerOpen: () => !!document.querySelector("[data-model-picker-content]"),
    openControl() { this.toggleModelPicker() },
    toggleModelPicker() {
      const el=document.querySelector("[data-model-picker-content]");
      if (el) el.remove();
      else if (state.delay) setTimeout(open,state.delay);
      else open();
    }
  };
  const props={compactDisabled:true, onCompactContext(){}, environmentId:"fixture",activeThreadId:"example",activeProjectId:null,routeThreadRef:null};
  fiber(editor,props,handle);
  fiber(editor.closest("form"),props);
  state.props=props;
  editor.closest("form").onsubmit=event=>{event.preventDefault();state.pressed++};
  editor.addEventListener("paste",event=>{
    event.preventDefault();
    const file=event.clipboardData.files[0], text=event.clipboardData.getData("text/plain");
    if (file) {
      state.files.push(file);
      const img=document.createElement("img");img.alt=file.name;img.width=50;img.src=URL.createObjectURL(file);
      editor.closest("form").append(img);
    } else if (text) { state.texts.push(text);editor.append(text) }
  });
  Object.defineProperty(navigator,"clipboard",{configurable:true,value:{
    async writeText(text) { state.hex=text },
    async write(items) { state.copied=await items[0].getType("image/png") },
  }});
  const c=document.createElement("canvas");c.width=1200;c.height=680;
  const ctx=c.getContext("2d");
  function rect(x,y,w,h,color,r=0){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
  function label(t,x,y,size,color="#ecf2ff",weight=500){ctx.fillStyle=color;ctx.font=weight+" "+size+"px Arial";ctx.fillText(t,x,y)}
  rect(0,0,1200,680,"#101928");rect(0,0,1200,80,"#172338");
  rect(42,25,28,28,"#729cff",7);label("Atlas",84,49,29,"white",600);label("Overview      Reports      Settings",760,46,20,"#b0c1dd");
  label("Weekly overview",50,153,39,"#eff4ff",600);
  for (const [i,k,v] of [[0,"Visits","12,840"],[1,"Sign-ups","326"],[2,"Conversion","9.7%"]]) {
    const x=48+i*374;rect(x,192,350,140,"#1b2b44",15);label(k,x+22,234,20,"#b7c9e2");label(v,x+22,298,44,"#ecf2ff",600)
  }
  rect(48,366,1098,266,"#19283f",16);label("Visits by day",78,412,23);
  const heights=[44,72,63,96,55,110,123];
  heights.forEach((h,i)=>{rect(108+i*145,570-h,101,h,i===6?"#61d7bd":"#739eff",6);label(["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][i],133+i*145,606,17,"#b0c1dd")});
  state.src=c.toDataURL();
  state.demoVideo=async()=>{
    const wrap=document.createElement("div");
    wrap.style.cssText="position:fixed;top:90px;left:15px;width:min(640px,90vw)";
    const video=document.createElement("video");
    video.controls=true;video.muted=true;video.style.width="100%";
    video.setAttribute("aria-label","Overview.webm");
    fiber(video,{actionsSource:{kind:"video"},videoClassName:"video"});
    video.srcObject=c.captureStream(10);
    wrap.append(video);
    document.body.append(wrap);
    wrap.addEventListener("click",()=>state.videoClicks=(state.videoClicks??0)+1);
    state.stopVideo=()=>{video.srcObject.getTracks().forEach(t=>t.stop());wrap.remove()};
    const playing=video.play();
    rect(1,1,2,2,"#ffffff");
    // Firefox advances the canvas stream automatically at the requested rate.
    video.srcObject.getVideoTracks()[0].requestFrame?.();
    await playing;
  };
  state.open=(src=state.src)=>{
    const dialog=document.createElement("div");dialog.setAttribute("role","dialog");
    dialog.innerHTML='<img alt="atlas.png" width="220"><div><span aria-live="polite" aria-atomic="true">1 of 1</span></div>';
    dialog.querySelector("img").src=src;
    fiber(dialog,{preview:{images:[]},onClose(){dialog.remove()}});
    document.body.append(dialog);
  };
}
