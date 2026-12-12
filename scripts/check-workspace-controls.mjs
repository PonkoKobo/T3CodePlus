import assert from "node:assert/strict";
import { fixture } from "./ux-fixture.mjs";

// Exercise the built bundles with a disposable project, no actual turns or compactions.
export async function checkWorkspaceControls(browser, code, desktop) {
  const page = await browser.newPage({ viewport: { width: 1180, height: 840 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(4600);
  const modules = {
    "collapsible-DDFZ63O2.js": `
      export const Hv = {
        startTurn: { label: "environment-data:commands:thread:start-turn", run() {} },
        setInteractionMode: { label: "environment-data:commands:thread:set-interaction-mode", run() {} }
      };
      export const projects = { projectsAtom: {}, projectAtom() {} };`,
    "diffRendering-DymrpUg7.js": `
      export const AF = () => {}, UF = () => {};
      export const AC = { get: () => [window.fixture.project] };`,
  };
  try {
    await page.route("**/*", route => {
      const name = new URL(route.request().url()).pathname.split("/").pop();
      if (route.request().isNavigationRequest()) return route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><script type="module" src="/assets/collapsible-DDFZ63O2.js"></script><body></body>',
      });
      return Object.hasOwn(modules, name) ? route.fulfill({ contentType: "text/javascript", body: modules[name] }) : route.abort();
    });
    await page.goto("https://plus.test/thread/example");
    await page.evaluate(fixture, desktop);
    await page.evaluate(() => {
      const editor = document.querySelector(".ProseMirror");
      const picker = document.createElement("button");
      picker.type = "button";
      picker.dataset.chatProviderModelPicker = "";
      picker.textContent = "Model";
      editor.after(picker);
      editor.__reactFiber$test.ref.current.getSendContext = () => ({
        selectedProvider: "codex", prompt: editor.textContent, providerAvailable: true,
        selectedModelSelection: { instanceId: "codex" },
      });
      window.fixture.project = { title: "Afterglow", id: "a", environmentId: "fixture", workspaceRoot: "/demo/Afterglow" };
      window.fixture.compactions = 0;
      Object.assign(window.fixture.props, {
        activeProjectId: "a", canOperateThread: true, draftId: "draft",
        usage: { providerInstanceId: "codex", model: "demo", contextWindow: { usedTokens: 148000, maxTokens: 200000 } },
        onCompactContext() {
          window.fixture.compactions++;
          return new Promise(resolve => { window.fixture.finish = resolve; });
        },
      });
      document.querySelector("#chat").insertAdjacentHTML("afterbegin", `
        <li data-testid="sidebar-project-folder">
          <button data-sidebar-row="folder:a"><span class="truncate">Afterglow</span></button>
          <span><button data-sidebar-action-for="folder:a">Action</button></span>
        </li><div data-thread-details-card><section>Context</section></div>`);
      document.querySelector("[data-sidebar-row]").__reactFiber$test = { memoizedProps: { group: window.fixture.project } };
      document.querySelector("[data-thread-details-card] section").__reactFiber$test = {
        memoizedProps: { headingId: "thread-details-context-heading" },
      };
      document.querySelector(".xterm").tabIndex = 0;
    });
    await page.addScriptTag({ content: code });
    const q = sel => page.locator(sel);
    const press = key => page.keyboard.press(key);
    const button = (name, scope = page) => scope.getByRole("button", { name, exact: true });
    const change = props => page.evaluate(props => {
      Object.assign(window.fixture.props, props);
      document.querySelector("#background").append(document.createTextNode(" "));
    }, props);
    const compact = q("[data-t3p-compact] button");
    await compact.waitFor();
    assert(await compact.isDisabled());
    await change({ compactDisabled: false });
    await q("[data-t3p-compact] button:enabled").waitFor();
    for (const field of [".ProseMirror", "#other", ".xterm"]) {
      await q(field).focus();
      await press("Shift+c");
    }
    assert.equal(await page.evaluate(() => fixture.compactions), 0);
    await q("#background").focus();
    await press("Shift+c");
    await press("Shift+c");
    assert.equal(await page.evaluate(() => fixture.compactions), 1);
    assert(await compact.isDisabled());
    await page.evaluate(() => fixture.finish());
    await q("[data-t3p-compact] button:enabled").waitFor();
    await compact.click();
    assert.equal(await page.evaluate(() => fixture.compactions), 2);
    await page.evaluate(() => fixture.finish());
    await change({ compactThreadUnavailable: true });
    await q("[data-t3p-compact]:not([data-pending]) button:disabled").waitFor();
    const budget = q("[data-t3p-budget]");
    const edit = button("Edit token warning threshold", budget);
    await edit.click();
    await budget.locator("input").fill("170k");
    await press("Escape");
    assert(await edit.evaluate(el => document.activeElement === el));
    assert.match(await budget.innerText(), /150k/);
    await edit.click();
    await budget.locator("input").fill("165k");
    await press("Enter");
    assert.match(await budget.innerText(), /165k/);

    const plan = button("Plan mode");
    const build = button("Build mode");
    assert.equal(await build.getAttribute("aria-pressed"), "true");
    await plan.click();
    await plan.click();
    assert.equal(await plan.getAttribute("aria-pressed"), "true");
    await change({ isSendBusy: true });
    await q("[data-t3p-plan-mode] button:disabled").first().waitFor();
    assert(await build.isDisabled());
    await change({ isSendBusy: false });
    // A proposed plan can only be implemented from an empty, idle composer.
    await page.evaluate(() => {
      window.fixture.implementations = [];
      window.fixture.props.captureDetachedSend = () => (...args) => window.fixture.implementations.push(args.at(-1).prompt);
    });
    await change({
      routeKind: "server", activeThreadRuns: [{ id: "run", status: "completed" }],
      promptHistoryEntries: [{ kind: "proposed-plan", proposedPlan: {
        status: "active", id: "plan", runId: "run", planMarkdown: "Adjust the title.",
      } }],
    });
    const editor = q(".ProseMirror");
    const implement = button("Implement plan");
    await editor.fill("One more question");
    await press("Enter");
    assert.deepEqual(await page.evaluate(() => fixture.implementations), []);
    assert(!await implement.isVisible());
    await editor.fill("");
    await implement.waitFor();
    await press("Enter");
    assert.deepEqual(await page.evaluate(() => fixture.implementations), ["PLEASE IMPLEMENT THIS PLAN:\n\nAdjust the title."]);
    await editor.fill("Example draft");
    await implement.waitFor({ state: "detached" });
    await build.click();
    assert.equal(await build.getAttribute("aria-pressed"), "true");
    assert.equal(await page.evaluate(() => fixture.pressed), 0);

    await q(".t3p-notes .t3p-notes-scope").filter({ hasText: "Afterglow" }).waitFor({ state: "attached" });
    await press("Control+Backquote");
    const notes = q(".t3p-notes-open");
    const text = notes.locator(".t3p-notes-summary textarea");
    await text.waitFor();
    const insert = button("Insert into draft", notes);
    const task = button("Add to Kanban", notes);
    assert(await insert.isDisabled() && await task.isDisabled());
    const body = "Lift the title above the ridge.";
    await text.fill("## Title cards\n\n" + body);
    await text.evaluate((el, length) => el.setSelectionRange(el.value.length - length, el.value.length), body.length);
    await insert.click();
    assert.deepEqual(await page.evaluate(() => fixture.texts), ["\n\n" + body]);
    await button("Done", notes).click();
    await notes.getByText(body, { exact: true }).evaluate(el => window.getSelection().selectAllChildren(el));
    await task.click();
    const board = q("dialog[data-t3p-project-board]");
    const title = board.getByLabel("Title", { exact: true });
    const save = button("Save task", board);
    assert.equal(await title.inputValue(), body);
    await press("Escape");
    await board.locator(".t3p-board-columns").waitFor();
    await press("Escape");
    await board.waitFor({ state: "detached" });
    await task.click();
    assert.equal(await title.inputValue(), "Title cards");
    await save.click();
    const card = board.locator("article").first();
    assert.equal(await card.locator(".t3p-board-card-notes").innerText(), body);
    await card.dragTo(board.locator('[data-status="doing"]'));
    assert.equal(await board.locator('[data-status="doing"] article').count(), 1);
    await board.getByLabel("Status for Title cards").selectOption("done");
    assert.equal(await board.locator("progress").getAttribute("value"), "1");
    await button("Add task to In progress", board).click();
    assert.equal(await board.getByLabel("Task status").inputValue(), "doing");
    await title.fill("Palette");
    await board.getByLabel(/File path/).fill("assets/sunrise.css");
    await save.click();
    const search = board.getByLabel("Search tasks");
    await search.fill("SUNRISE");
    assert.equal(await board.locator("article").count(), 1);
    await press("Escape");
    assert.equal(await board.locator("article").count(), 2);
    await page.setViewportSize({ width: 360, height: 740 });
    await button("Palette", board).click();
    await button("Delete task", board).click();
    await button("Keep task", board).click();
    await button("Delete task", board).click();
    await button("Confirm delete", board).click();
    assert.equal(await board.locator("article").count(), 1);
    assert(await board.evaluate(el => el.scrollWidth <= el.clientWidth));
    await press("Escape");
    await page.setViewportSize({ width: 1180, height: 840 });
    await button("Personal", notes).click();
    assert(!await insert.isVisible() && !await task.isVisible());
    await press("Control+Backquote");
    await change({ compactThreadUnavailable: false });
    await q("[data-t3p-compact] button:enabled").waitFor();
    await button("Open project board · Afterglow").click();
    await board.locator('[data-status="done"] article').waitFor();
    await button("Close", board).focus();
    await press("Shift+c");
    assert.equal(await page.evaluate(() => fixture.compactions), 2);
    assert.equal(await page.evaluate(() => fixture.pressed), 0);
    assert.deepEqual(errors, []);
    await page.evaluate(() => window.__t3p.stop());
  } finally {
    await page.context().close();
  }
}
