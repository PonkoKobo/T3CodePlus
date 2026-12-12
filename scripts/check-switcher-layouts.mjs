import assert from "node:assert/strict";
import { fixture } from "./ux-fixture.mjs";

// Projects, like models and effort, are selected through T3's own picker callback.
// Serve a delayed list with more than one wheel page, including unpinned projects.
function draft() {
  fixture.fullEffort = true;
  fixture.projects = [];
  fixture.projectDelay = 0;
  const items = Array.from({ length:13 }, (_, i) => ({
    value: "project-" + i,
    label: i === 1 ? "Illustrated field guide to the northern coastline" : "Workspace " + (i + 1),
  }));
  localStorage.removeItem("t3p.project-list");
  const trigger = document.createElement("button");
  trigger.dataset.draftProjectTrigger = "";
  const props = {
    value: items[0], items,
    onOpenChange(open) {
      props.open = open;
      if (!open) return document.querySelector("[data-slot=combobox-popup]")?.remove();
      setTimeout(() => {
        if (!props.open) return;
        const popup = document.createElement("div");
        popup.dataset.slot = "combobox-popup";
        for (const [i,value] of items.entries()) {
          const option = document.createElement("div");
          option.setAttribute("role","option");
          option.setAttribute("aria-selected", String(props.value === value));
          option.__reactFiber$test = { memoizedProps: {value} };
          const pin = document.createElement("button");
          pin.__reactFiber$test = { memoizedProps: {pinned:i<10, onToggle(){}} };
          option.append(value.label, pin);
          popup.append(option);
        }
        document.body.append(popup);
      }, fixture.projectDelay);
    },
    onValueChange(value) {
      fixture.projects.push(value.value);
      props.value = value;
      trigger.textContent = value.label;
    },
  };
  trigger.textContent = props.value.label;
  trigger.__reactFiber$test = { memoizedProps:props };
  document.querySelector("#chat").append(trigger);
}

export async function checkSwitcherLayouts(browser, code, desktop) {
  const page = await browser.newPage({ viewport:{width:1100,height:740} });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(3800);
  const q = css => page.locator(css);
  const key = k => page.keyboard.press(k);
  const wait = ms => page.waitForTimeout(ms);
  const menu = q("[data-t3p-menu]");
  const toolbar = q("[data-t3p-loaded]");
  const layout = kind => menu.getByRole("radiogroup", { name:kind+" layout", exact:true });
  const radio = (kind,name) => layout(kind).getByRole("radio", { name,exact:true });
  const chooser = kind => q(kind === "Effort" ? "[data-t3p-effort-carousel]" : `[data-t3p-carousel="${kind.toLowerCase()}"]`);
  const mods = { Models:["Control","Alt"], Effort:["Alt"], Projects:["Control","Shift"] };
  const init = async () => {
    await page.evaluate(fixture, desktop);
    await page.evaluate(draft);
    await page.addScriptTag({content:code});
    await toolbar.waitFor();
  };
  const settings = async () => {
    await toolbar.click();
    await menu.getByRole("tab",{name:"Settings"}).click();
  };
  const hold = async (kind, expected) => {
    await q("#background").focus();
    const {width,height} = page.viewportSize();
    await page.mouse.move(width / 2, height / 2);
    for (const mod of mods[kind]) await page.keyboard.down(mod);
    const panel = chooser(kind);
    await panel.getByRole("option").first().waitFor();
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-t3p-project-silent"));
    assert.equal(await panel.getAttribute("data-layout"),expected);
    const box = await panel.boundingBox();
    assert.ok(box.x>=0 && box.y>=0 && box.x+box.width<=width+1 && box.y+box.height<=height+1, kind+" overflows "+expected);
    return panel;
  };
  const release = async (kind,cancel=false) => {
    if (cancel) await key("Escape");
    for (const mod of [...mods[kind]].reverse()) await page.keyboard.up(mod);
    await wait(170);
    assert.equal(await chooser(kind).count(),0);
  };
  const point = async item => {
    const b = await item.boundingBox();
    await page.mouse.move(b.x+b.width/2, b.y+b.height/2);
  };
  try {
    await page.route("**/*", r => r.request().isNavigationRequest()
      ? r.fulfill({contentType:"text/html", body:"<!doctype html><title>Layout fixture</title><body></body>"}) : r.abort());
    await page.goto("https://plus.test/draft/layouts");
    await init();
    await settings();
    const search = menu.locator(".t3p-panel-search input");
    await search.fill("circular project");
    assert.ok(await layout("Projects").isVisible());
    assert.ok(await layout("Models").isHidden());
    await search.fill("");
    for (const [kind,name] of [["Models","Wheel"],["Projects","Vertical"],["Effort","Vertical"]]) {
      assert.ok(await radio(kind,name).isChecked(), kind+" default");
    }
    await radio("Models","Wheel").focus();
    await key("ArrowRight");
    assert.ok(await radio("Models","Vertical").isChecked());
    await radio("Projects","Wheel").check();
    await radio("Effort","Wheel").check();
    await menu.getByRole("radio",{name:"Scroll down",exact:true}).check();
    await key("Escape");
    await page.reload();
    await init();
    await settings();
    assert.ok(await radio("Models","Vertical").isChecked());
    assert.ok(await radio("Projects","Wheel").isChecked());
    assert.ok(await menu.getByRole("radio",{name:"Scroll down",exact:true}).isChecked());
    await key("Escape");

    let panel = await hold("Models","vertical");
    assert.equal(await panel.getByRole("listbox").getAttribute("aria-orientation"),"vertical");
    await key("ArrowDown");
    await release("Models");
    assert.deepEqual(await page.evaluate(()=>fixture.picks),["model:6:claudeslot3"]);
    panel = await hold("Projects","wheel");
    const hub = panel.locator(".t3p-wheel-hub");
    const options = panel.getByRole("option");
    assert.equal(await options.count(),9);
    assert.equal(await panel.locator("path[data-disabled]").count(),0);
    await point(options.nth(1));
    assert.match(await hub.innerText(),/northern coastline/);
    await point(hub);
    await release("Projects");
    assert.deepEqual(await page.evaluate(()=>fixture.projects),[],"center must cancel");
    await hold("Projects","wheel");
    const center = await hub.boundingBox();
    await key("PageDown");
    assert.equal(await options.count(),4);
    assert.equal(await options.locator("kbd").count(),0,"don't advertise inaccessible shortcuts");
    assert.deepEqual(await hub.boundingBox(),center,"hub jumped between pages");
    await point(options.nth(2));
    await release("Projects");
    assert.deepEqual(await page.evaluate(()=>fixture.projects),["project-11"]);
    await page.evaluate(()=>{ localStorage.removeItem("t3p.project-list"); fixture.projectDelay=185; });
    await q("#background").focus();
    await page.keyboard.down("Control");await page.keyboard.down("Shift");
    await q("#chat").evaluate(el=>el.dispatchEvent(new WheelEvent("wheel",{ctrlKey:true,shiftKey:true,deltaY:80,bubbles:true,cancelable:true})));
    await page.keyboard.up("Shift");await page.keyboard.up("Control");
    await page.waitForFunction(()=>fixture.projects.length===2);
    assert.equal(await page.evaluate(()=>fixture.projects.at(-1)),"project-12","late list lost scroll");
    await page.evaluate(()=>fixture.projectDelay=0);
    panel = await hold("Effort","wheel");
    await point(panel.getByRole("option").nth(5));
    await point(panel.locator(".t3p-wheel-hub"));
    await release("Effort");
    assert.deepEqual(await page.evaluate(()=>fixture.levels),[]);
    await hold("Effort","wheel");
    await point(panel.getByRole("option").nth(6));
    await release("Effort");
    assert.deepEqual(await page.evaluate(()=>fixture.levels),["persistent"]);
    await hold("Effort","wheel");
    await key("ArrowDown");
    assert.match(await panel.locator(".t3p-wheel-hub").innerText(),/Extra High/);
    await release("Effort",true);

    await page.setViewportSize({width:320,height:490});
    panel = await hold("Projects","wheel");
    assert.ok(await panel.evaluate(el=>el.hasAttribute("data-compact")));
    await release("Projects",true);
    await settings();
    assert.ok(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    for (const kind of Object.keys(mods)) await radio(kind,"Horizontal").check();
    await menu.getByRole("radio",{name:"Scroll up",exact:true}).check();
    await key("Escape");
    for (const kind of Object.keys(mods)) {
      panel = await hold(kind,"horizontal");
      if (kind === "Effort") {
        const list = panel.getByRole("listbox");
        assert.ok(await list.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"The entire effort scale should fit.");
        await list.evaluate(el=>el.dispatchEvent(new WheelEvent("wheel",{altKey:true,deltaX:80,bubbles:true,cancelable:true})));
        assert.match(await panel.locator(".t3p-effort-title").innerText(),/Extra High/);
      } else await key("ArrowRight");
      const selected = panel.locator('[role=option][aria-selected=true]');
      const b = await selected.boundingBox();
      assert.ok(b.x >= 0 && b.x+b.width <= 321,kind+" did not reveal selection");
      await release(kind);
    }
    assert.equal(await page.evaluate(()=>fixture.projects.at(-1)),"project-0");
    assert.equal(await page.evaluate(()=>fixture.levels.at(-1)),"extra high");
    assert.equal(await page.evaluate(()=>fixture.picks.at(-1)),"model:6:claudeslot4");
    await settings();
    await radio("Projects","Vertical").check();
    await radio("Effort","Vertical").check();
    assert.ok(await menu.getByRole("radio",{name:"Bottom up",exact:true}).isChecked());
    await key("Escape");
    panel = await hold("Projects","vertical");
    assert.equal(await panel.getByRole("listbox").getAttribute("aria-orientation"),"vertical");
    await panel.getByRole("option").nth(1).click();
    await release("Projects");
    assert.equal(await page.evaluate(()=>fixture.projects.at(-1)),"project-1");
    // A quick Alt + arrow belongs to the browser or text editor.
    assert.equal(await page.evaluate(() => {
      const send = (type,key,altKey) => document.activeElement.dispatchEvent(
        new KeyboardEvent(type,{key,altKey,bubbles:true,cancelable:true}));
      send("keydown","Alt",true);
      const native = send("keydown","ArrowRight",true);
      send("keyup","Alt",false);
      return native;
    }), true);
    await page.evaluate(() => Object.assign(fixture, {
      tiers:["Standard","Fast","Ultrafast"], speed:"Standard", changes:0, levels:[],
    }));
    for (const layout of ["Vertical","Horizontal","Wheel"]) {
      await settings();
      await radio("Effort",layout).check();
      await key("Escape");
      panel = await hold("Effort",layout.toLowerCase());
      const speed = panel.locator(".t3p-speed [aria-selected=true]");
      await key("ArrowRight");
      assert.equal(await speed.textContent(),"Fast");
      await key("ArrowRight");
      assert.equal(await speed.textContent(),"Ultrafast");
      await key("ArrowLeft");
      await key("ArrowUp");
      assert.equal(await speed.textContent(),"Fast");
      await release("Effort",true);
      assert.equal(await page.evaluate(()=>fixture.changes),0);
    }
    await page.evaluate(()=>fixture.blockedSpeed="Fast");
    await hold("Effort","wheel");
    await key("ArrowRight");
    await key("ArrowUp");
    await release("Effort");
    assert.deepEqual(await page.evaluate(()=>[fixture.speed,fixture.levels]),["Ultrafast",["extra high"]]);
    await page.evaluate(()=>Object.assign(fixture, {
      tiers:["Standard","Fast"],fastToggle:true,speed:"Fast",blockedSpeed:null,
    }));
    await hold("Effort","wheel");
    await key("ArrowLeft");
    await release("Effort");
    assert.deepEqual(await page.evaluate(()=>[fixture.speed,fixture.changes]),["Standard",2]);
    await hold("Effort","wheel");
    await key("ArrowRight");
    await page.evaluate(()=>fixture.props.activeThreadId="other");
    await release("Effort");
    assert.equal(await page.evaluate(()=>fixture.changes),2);
    assert.deepEqual(errors,[]);
    await page.evaluate(()=>__t3p.stop());
  } finally {
    await page.context().close();
  }
}
