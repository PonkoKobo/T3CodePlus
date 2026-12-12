import { test } from "node:test";
import assert from "node:assert/strict";
import { labFor, modelTone, effortTone } from "../src/core/labColors.js";
import { radialIndex, stepFavorite } from "../src/core/modelKeys.js";
import { wheelStep } from "../src/core/interactions.js";
import { nearestRow } from "../src/core/reorderRows.js";
import { badgeTextColor, normalizeHex, translated, wheelPixels, onStroke } from "../src/core/annotate/geometry.js";
import { currentFiberOf } from "../src/core/react.js";

test("lab colors follow the model across gateways, and shade by recognizable tier and effort", () => {
  const orange = labFor({name:"Claude Opus", provider:"OpenRouter"});
  assert.equal(orange.label,"Claude");
  assert.equal(orange.hue,labFor({slug:"anthropic/claude-sonnet", provider:"Proxy"}).hue);
  assert.equal(labFor({name:"GPT-6.2-Astra",provider:"Codex"}).label,"OpenAI");
  assert.equal(labFor({name:"Gemini Flash"}).label,"Gemini");
  assert.equal(labFor({name:"Mystery model",provider:"DeepSeek"}).label,"DeepSeek");
  assert.ok(modelTone({name:"Haiku"}) < modelTone({name:"Sonnet"}));
  assert.ok(modelTone({name:"Sonnet"}) < modelTone({name:"Opus"}));
  assert.equal(modelTone({name:"Atlas v7.5"}),modelTone({name:"Atlas v5.1"}));
  assert.deepEqual([0,1,2,3,4].map(i=>effortTone(i,5)),[0,.25,.5,.75,1]);
  assert.equal(effortTone(0,1),.5);
});

test("a model wheel has an inert center, clockwise sectors and no targets when empty", () => {
  assert.equal(radialIndex(0,0,6,200),-1);
  assert.equal(radialIndex(40,30,8,200),-1);
  assert.equal(radialIndex(0,-100,0,200),-1);
  for (let count=1;count<=9;count++) {
    for (let i=0;i<count;i++) {
      const angle=2*Math.PI*i/count;
      assert.equal(radialIndex(Math.sin(angle)*140,-Math.cos(angle)*140,count,200),i);
    }
  }
});

test("arrows skip unavailable entries even when the picker finishes late", () => {
  const rows=[{}, {disabled:true}, {}, {}];
  assert.equal(stepFavorite(rows,-1,-1),3);
  assert.equal(stepFavorite(rows,-1,1),0);
  assert.equal(stepFavorite(rows,0,1),2);
  assert.equal(stepFavorite(rows,0,5),3);
  assert.equal(stepFavorite(rows,2,-4),0);
  assert.equal(stepFavorite([{disabled:true}],0,1),-1);
  assert.equal(stepFavorite([],0,-1),-1);
});

test("small trackpad deltas accumulate only within a continuous gesture", () => {
  const state={};
  const sample=(timeStamp,deltaY,deltaX=0,deltaMode=0)=>wheelStep(state,{timeStamp,deltaY,deltaX,deltaMode});
  assert.equal(sample(0,23),0);
  assert.equal(sample(40,21),1);
  assert.equal(sample(80,32),0);
  assert.equal(sample(90,-15),0);
  assert.equal(sample(500,-29),0);
  assert.equal(sample(520,0,-18),-1);
  assert.equal(sample(550,1,0,1),1);
  assert.equal(sample(570,0),0);
  assert.equal(wheelPixels({deltaY:3,deltaMode:1},600),48);
  assert.equal(wheelPixels({deltaY:-1,deltaMode:2},580),-580);
});

test("both ends of a variable-height reorder list are reachable with a clamped pointer", () => {
  const rows=[{top:10,height:20},{top:41,height:27},{top:80,height:32}];
  assert.equal(nearestRow(rows,20),0);
  assert.equal(nearestRow(rows,48),1);
  assert.equal(nearestRow(rows,96),2);
  assert.equal(nearestRow(rows,990),2);
});

test("ink accepts complete RGB hex only and chooses readable badge text",() => {
  assert.equal(normalizeHex(" #0Af "),"#00aaff");
  assert.equal(normalizeHex("092add"),"#092add");
  for (const value of ["","12345","##333","#11223344","#FFFFFG","red"]) assert.equal(normalizeHex(value),null);
  assert.equal(badgeTextColor("#fff"),"#090909");
  assert.equal(badgeTextColor("#101928"),"#fff");
  assert.equal(badgeTextColor("#0f0"),"#090909");
});

test("mark hits follow outlines, dragging preserves shape, badge visibility and the original", () => {
  const box={tool:"box",points:[{x:70,y:80},{x:30,y:20}],note:"keep"};
  assert.ok(onStroke(box,{x:72,y:54},3));
  assert.ok(!onStroke(box,{x:50,y:50},4));
  const arrow={tool:"arrow",points:[{x:0,y:0},{x:22,y:22}]};
  assert.ok(onStroke(arrow,{x:15,y:17},2));
  assert.ok(!onStroke(arrow,{x:45,y:45},3));
  const pen={tool:"pen",points:[{x:0,y:5},{x:0,y:5},{x:23,y:5}]};
  assert.ok(onStroke(pen,{x:14,y:7},2));
  const next=translated(box,{x:-500,y:500},90,120,24,10);
  assert.equal(next.points[0].x-next.points[1].x,40);
  assert.equal(next.points[0].y-next.points[1].y,60);
  assert.equal(next.note,"keep");
  assert.deepEqual(box.points,[{x:70,y:80},{x:30,y:20}]);
  const pin=translated({tool:"pin",points:[{x:6,y:8}]},{x:500,y:-400},80,60,22,12);
  assert.ok(pin.points[0].x<90 && pin.points[0].y>-10);
});

test("a shared React subtree uses the host's committed props after a pin toggle", () => {
  const host={nodeType:1,__reactProps$test:{pinned:true}};
  const alternate={memoizedProps:host.__reactProps$test};
  host.__reactFiber$test={alternate,stateNode:host,memoizedProps:{pinned:false}};
  assert.equal(currentFiberOf(host),alternate);
});
