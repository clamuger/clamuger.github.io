import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "vite";
import {shirt,check} from "../src/craft/model.js";

test("IL750 thresholds, simulation and macro blocks",async()=>{
  const server=await createServer({server:{middlewareMode:true,hmr:false},appType:"custom"});
  try {
    const {run}=await server.ssrLoadModule("/src/craft/run.js");
    const v={...shirt,level:100,craftsmanship:5380,control:4650,cp:600,manipulation:false,seconds:2};
    assert.match(check({...v,craftsmanship:5379}),/還差 1/);
    assert.ok(check({...v,initial:9501}));
    const result=run(v);
    assert.deepEqual([result.bp,result.bq],[286,258]);
    assert.ok(result.final.prog>=v.progress && result.final.cp>=0);
    assert.ok(result.blocks.every(b=>b.split("\n").length<=15 && !b.includes("掌握")));
    const easy=run({...v,progress:1,initial:100,quality:100,cp:0});
    assert.equal(easy.count,1);
    assert.ok(easy.optimal);
    const safe={...v,guarantee:true,seconds:0.5,progress:20,quality:500,initial:0};
    assert.ok(check({...safe,canHq:false}));
    assert.equal(run(safe).minimum,500);
    assert.throws(()=>run({...safe,cp:0}),/未找到確保 HQ/);

    const {minimumQuality}=await server.ssrLoadModule("/src/craft/minimum.js");
    const {A}=await server.ssrLoadModule("/src/craft/sim/actions.ts");
    const s={jobLevel:100,baseQuality:101,baseProgress:100,maxCp:600,
      maxDurability:70,maxQuality:10000,maxProgress:500,allowed:Array(35).fill(true)};
    const {Observe:O,BasicTouch:B}=A;
    assert.equal(minimumQuality([B],s),101);
    assert.equal(minimumQuality([O,B],s),101);
    assert.equal(minimumQuality([O,O,B],s),50);
    assert.equal(minimumQuality([O,B,B],s),212);
    assert.equal(minimumQuality([O,O,B,O,O,B],s),105);
    assert.equal(minimumQuality([A.TrainedEye],s),10000);
  } finally { await server.close(); }
});
