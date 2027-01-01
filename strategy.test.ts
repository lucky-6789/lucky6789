import {test} from "node:test";
import assert from "node:assert/strict";
import {decide,targetForDecision,type Snapshot,type Decision} from "./racer.js";
import {sizeAndStops} from "./risk.js";
const mk=(direction=1,width=0.006,scale=1):Snapshot=>({
 asset:"BTC",interval:"4h",candles:Array.from({length:60},(_,i)=>{
  const c=(100+direction*i*.16+.40*Math.sin(i*1.8))*scale;
  return {t:i*14_400_000,o:c,h:c*(1+width),l:c*(1-width),c,v:100};
 })
});
const d=(size:number,action:Decision["action"]="long"):Decision=>({size,action,stop:null,take:null,reason:"test"});
const sig={bias:"long" as const,strength:.5,reason:"test"};
test("relative ATR sizing is scale invariant",()=>{
 const a=sizeAndStops(mk(),sig).size,b=sizeAndStops(mk(1,.006,1000),sig).size;
 assert.ok(Math.abs(a-b)<1e-10);
 assert.ok(a>0.1&&a<0.3);
});
test("no forced minimum; cap remains 1.00",()=>{
 const weak=sizeAndStops(mk(1,.03),sig);
 assert.ok(weak.size>0&&weak.size<.1);
 const quiet={...mk(),candles:mk().candles.map(c=>({...c,o:100,c:100,h:100.01,l:99.99}))};
 assert.equal(sizeAndStops(quiet,sig).size,1);
 assert.equal(targetForDecision(d(4,"short")),-1);
 assert.equal(targetForDecision(d(.07)),.07);
});
test("directional stop/take geometry",()=>{
 const s=mk(),p=s.candles.at(-1)!.c;
 const a=sizeAndStops(s,sig),b=sizeAndStops(s,{...sig,bias:"short"});
 assert.ok(a.stop<p&&a.take>p&&b.stop>p&&b.take<p);
});
test("invalid/short history holds, legitimate flat closes",async()=>{
 const s=mk();s.candles[4].c=NaN;
 assert.equal(targetForDecision(await decide(s)),null);
 assert.equal(targetForDecision(await decide({...mk(),candles:mk().candles.slice(0,10)})),null);
 assert.equal(targetForDecision(d(0,"flat")),0);
 assert.equal(targetForDecision(d(NaN)),null);
});
test("signed mapping and preserved directional signals",async()=>{
 assert.equal(targetForDecision(d(.2,"short")),-.2);
 assert.equal((await decide(mk(1))).action,"long");
 assert.equal((await decide(mk(-1))).action,"short");
});
