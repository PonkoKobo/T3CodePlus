import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyProjectOrder, exchangeOrders, keepPinOrder, orderedTokens, orderToken, projectTokens, shortcutDirectory, syncedPinOrder, validOrder,
} from "../src/core/shortcutOrders.js";

const scope = "b".repeat(64);
const a = "1".repeat(64), b = "2".repeat(64), c = "3".repeat(64);
const favorites = ["model:5:codexatlas", "model:6:claudeexample"];
const reverse = favorites.toReversed();
function workspace() {
  const files = new Map();
  return {
    files, writes:0,
    async read(path) { return {exists:files.has(path), contents:files.get(path)}; },
    async list() { return {entries:[...files.keys()].map(path => ({path,kind:"file"}))}; },
    async write(path, contents) {
      this.writes++;
      files.set(path,contents);
    },
  };
}
function client(id, init = {}) {
  const orders = {favorites:[],projects:[],...init};
  const pending = {};
  return {
    writer:id.repeat(32), scope, orders, pending,
    active:() => true,
    readLocal:() => ({orders:{...orders},pending:{...pending}}),
    apply(values) { Object.assign(orders,values); },
    acknowledge(values) {
      for (const [key,stamp] of Object.entries(values)) if (pending[key] === stamp) delete pending[key];
    },
  };
}

test("first use pulls existing lists before seeding, both directions sync and idle clients never rewrite", async () => {
  const ws = workspace();
  const desktop = client("1", {favorites, projects:[a,b]});
  const remote = client("2", {favorites:reverse, projects:[b,a]});
  await exchangeOrders(ws,desktop);
  await exchangeOrders(ws,remote);
  assert.equal(ws.writes,2);
  assert.deepEqual(remote.orders,desktop.orders);
  remote.orders.projects = [b,a];
  remote.pending.projects = "drag";
  await exchangeOrders(ws,remote);
  await exchangeOrders(ws,desktop);
  assert.deepEqual(desktop.orders,{favorites,projects:[b,a]});
  assert.deepEqual(remote.pending,{});
  await exchangeOrders(ws,desktop);
  await exchangeOrders(ws,remote);
  assert.equal(ws.writes,3);
  assert.match(ws.files.get(shortcutDirectory+"/.gitignore"),/\n\*\n/);
});

test("simultaneous model and pin edits merge, same-list ties converge without wall clock timestamps", async () => {
  const ws=workspace();
  const one=client("a",{favorites,projects:[a,b]});
  const two=client("b");
  await exchangeOrders(ws,one);
  await exchangeOrders(ws,two);
  one.orders.favorites=reverse;
  one.pending.favorites="new";
  two.orders.projects=[b,a];
  two.pending.projects="new";
  await Promise.all([exchangeOrders(ws,one),exchangeOrders(ws,two)]);
  await Promise.all([exchangeOrders(ws,one),exchangeOrders(ws,two)]);
  assert.deepEqual(one.orders,{favorites:reverse,projects:[b,a]});
  assert.deepEqual(two.orders,one.orders);
  one.orders.projects=[a,c];one.pending.projects="a";
  two.orders.projects=[b,c];two.pending.projects="b";
  await Promise.all([exchangeOrders(ws,one),exchangeOrders(ws,two)]);
  await Promise.all([exchangeOrders(ws,one),exchangeOrders(ws,two)]);
  assert.deepEqual(two.orders,one.orders);
});

test("foreign hosts, UI flags, launchers, project names and paths are never used as shortcut data", async () => {
  const ws=workspace();
  const key="C:/My Private Folder/Example";
  const tokens=await projectTokens([
    {projectKey:key,pinned:true,memberProjectRefs:[{environmentId:"mine",projectId:"atlas"}]},
    {key:"different",pinned:true,memberProjectRefs:[{environmentId:"other",projectId:"foreign"}]},
    {key:"loose",pinned:false,memberProjectRefs:[{environmentId:"mine",projectId:"unpinned"}]},
  ],"mine",scope);
  assert.equal(tokens.size,1);
  assert.deepEqual(orderedTokens(["different",key,"loose"],tokens),[await orderToken([scope,"atlas"])]);
  const one=client("a",{favorites, projects:tokens.get(key),launchers:[key],ui:true});
  await exchangeOrders(ws,one);
  const files=JSON.stringify([...ws.files]);
  assert.doesNotMatch(files,/Private Folder|launchers|ui|foreign|unpinned/);
  const other=client("a",{favorites:reverse});
  other.scope="f".repeat(64);
  await exchangeOrders(ws,other);
  assert.deepEqual(other.orders,{favorites:reverse,projects:[]});
  assert.notEqual(await orderToken([scope,"atlas"]),await orderToken([other.scope,"atlas"]));
});

test("project order keeps disconnected slots and maps differently grouped keys without adding pins", async () => {
  const tokens=new Map([["A",[a]],["B",[b]],["AB",[a,b]],["C",[c]]]);
  assert.deepEqual(applyProjectOrder(["A","other","B","new"],[b,c,a],tokens),["B","other","A","new"]);
  assert.deepEqual(applyProjectOrder(["AB","C"],[c,b,a],tokens),["C","AB"]);
  const ws=workspace();
  const one=client("1",{projects:[a,c,b]});
  const two=client("2",{projects:[b,a]});
  await exchangeOrders(ws,one);
  two.pending.projects="move";
  await exchangeOrders(ws,two);
  await exchangeOrders(ws,one);
  assert.deepEqual(one.orders.projects,[b,c,a]);
});

test("an order received before the project picker mounts applies once its real keys are known", t => {
  t.after(() => keepPinOrder());
  keepPinOrder(new Map([["A", [a]], ["B", [b]], ["C", [c]]]), [b, c, a]);
  assert.deepEqual(syncedPinOrder([]), []);
  const keys = ["A", "elsewhere", "B"];
  assert.deepEqual(syncedPinOrder(keys), ["B", "elsewhere", "A"]);
  keepPinOrder();
  assert.equal(syncedPinOrder(keys), keys, "a local edit or disconnect must clear the cached order");
});

test("a late write cannot acknowledge a newer drag, an offline retry keeps its pending order", async () => {
  const ws=workspace();
  const sender=client("a",{favorites});
  await exchangeOrders(ws,sender);
  sender.orders.favorites=reverse;
  sender.pending.favorites="offline";
  const write=ws.write.bind(ws);
  ws.write=async()=>{throw new Error("offline")};
  await assert.rejects(exchangeOrders(ws,sender),/offline/);
  assert.equal(sender.pending.favorites,"offline");
  ws.write=async(...args)=>{
    sender.pending.favorites="second";
    sender.orders.favorites=favorites;
    await write(...args);
  };
  await exchangeOrders(ws,sender);
  assert.deepEqual(sender.pending,{favorites:"second"});
  ws.write=write;
  await exchangeOrders(ws,sender);
  const other=client("c");
  await exchangeOrders(ws,other);
  assert.deepEqual(other.orders.favorites,favorites);
  assert.deepEqual(sender.pending,{});
});

test("invalid files, foreign ignore rules, truncated listings and a cancelled request fail closed",async()=>{
  const ws=workspace(),one=client("a",{favorites});
  const ignore=shortcutDirectory+"/.gitignore";
  ws.files.set(ignore,"existing");
  await assert.rejects(exchangeOrders(ws,one),/different/);
  assert.equal(ws.writes,0);
  ws.files.clear();
  await exchangeOrders(ws,{...one,active:()=>false});
  assert.equal(ws.writes,0);
  await exchangeOrders(ws,one);
  const key=[...ws.files.keys()].find(k=>k.endsWith("json"));
  for (const contents of ["{", '{"version":1,"projects":{"keys":["path"],"revision":1}}',
    '{"version":1,"favorites":{"keys":["model:1:x"],"revision":1}}','{"version":1,"launchers":[]}']) {
    ws.files.set(key,contents);
    await assert.rejects(exchangeOrders(ws,one),/invalid/);
    assert.equal(ws.files.get(key),contents);
  }
  ws.list=async()=>({truncated:true,entries:[]});
  await assert.rejects(exchangeOrders(ws,one),/incomplete/);
  assert.equal(ws.writes,2);
  assert.ok(validOrder("favorites",favorites));
  for(const bad of [["model:03:abcx"],["model:3:abcx\n"],[favorites[0],favorites[0]],Array(520).fill("test")])
    assert.equal(validOrder("favorites",bad),false);
});
