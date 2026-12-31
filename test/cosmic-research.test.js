import test from "node:test";
import assert from "node:assert/strict";
import {bonusPercent, parseResearchStages, researchState, researchRows} from "../src/cosmicResearch.js";
const groups = [
  [[0,200,500,700,1000,1300,1700,2200,2800,3000,3450,3900,4300,4700], [500,800,1000,1500,2000,2500,3000,3000,3000,4200,4600,5000,5200,5500]],
  [[0,0,0,300,800,1200,1700,2300,2900,3000,3400,3800,4300,4700], [0,0,1000,1500,2000,2500,3000,3000,3000,3800,4500,5000,5200,5500]],
  [[0,0,0,0,0,500,1100,1700,2300,3000,3250,3650,4150,4700], [0,0,0,0,1500,2000,2500,2500,3000,3800,4300,5000,5200,5500]],
  [[0,0,0,0,0,0,0,700,1500,2000,2250,2650,3200,4000], [0,0,0,0,0,0,1000,1500,2000,3000,3800,4600,5000,5200]],
  [[0,0,0,0,0,0,0,0,0,0,100,400,900,1500], [0,0,0,0,0,0,0,0,0,800,1500,2000,2500,3000]]
];
const stages = parseResearchStages([1,...groups.flat(2)].map(String));
test("stage gates are based on actual storage caps, not mission rank",()=>{
  const early=researchState(stages,{stage:8,points:[]});
  assert.equal(early.space[4],0);
  const late=researchState(stages,{stage:9,points:[3400,3400,3200,2500,0]});
  assert.equal(late.space[4],800);
  assert.equal(late.gap[4],100);
  assert.deepEqual(researchState(stages,{stage:13,points:[]}).gap,[0,0,0,0,0]);
  assert.equal(researchState(stages,{stage:-1,points:[]}),null);
});
const s={p:1,world:"測試",progress:{"1:測試":12}};
const a={id:1,rank:"A",name:"first",minLog:0,silver:100,gold:200,amounts:[0,2,3,0,0,0,4,5]};
const b={id:2,rank:"高難+",name:"last",minLog:14,silver:100,gold:200,amounts:[20,2,3,0,0,0,40,50]};
const chain={p:1,id:1,minLog:14,jobs:["烹調"],type:"一般",label:"一般",steps:[a,b]};
const options={job:"烹調",rank:"A級全部",rating:5,state:null,estimates:{},now:Date.now(),alerts:[],liveOnly:false,usefulOnly:false,scope:"route",sort:"sum"};
test("research view preserves unlocked prefix even when later EX+ is construction locked",()=>{
  assert.deepEqual(researchRows([chain],s,options).map(r=>r.m.id),[1]);
  const rows=researchRows([chain],{...s,progress:{"1:測試":14}},options);
  assert.equal(rows[0].m.id,2);
  assert.deepEqual(rows[0].raw,[0,0,0,220,275]);
});
test("grade, chain scope, cap, gap, failure probability and timing are independent",()=>{
  const state=researchState(stages,{stage:9,points:[3450,3400,3250,2200,95]});
  const opts={...options,rating:4,state,estimates:{"route:2":{minutes:2,chance:50}},sort:"rate"};
  const rows=researchRows([chain],{...s,progress:{"1:測試":14}},opts);
  assert.deepEqual(rows[0].raw,[0,0,0,180,225]);
  assert.deepEqual(rows[0].useful,[0,0,0,50,5]);
  assert.equal(rows[0].total,55);
  assert.equal(rows[0].rate,13.75);
  assert.deepEqual(researchRows([chain],s,{...opts,scope:"single"})[0].raw,[0,0,0,16,20]);
});
test("skip hard retains regular prefixes and excludes all dependent stages",()=>{
  for(const rank of ["高難","高難+"]) {
    const steps=[a,{...b,rank,minLog:0},{...a,id:3}];
    for (const scope of ["single","route"]) {
      const rows=researchRows([{...chain,steps}],s,{...options,scope,rank:"全部等級",skipHard:true});
      assert.deepEqual(rows.map(r=>r.m.id),[1]);
    }
  }
});

test("plan bonuses are independent, per mission, before caps and never on credits",()=>{
  assert.deepEqual([0,1,2,3,4,5,11].map(bonusPercent),[0,50,50,100,100,150,150]);
  const at = stage => researchState(stages,{stage,points:[]},[1,3]);
  assert.equal(at(8).bonus,50);
  assert.equal(at(9).bonus,100);
  const steps=[a,{...a,id:3}];
  const get = state => researchRows([{...chain,steps}],s,{...options,state}).find(r=>r.m.id===3);
  assert.equal(get(at(8)).earned[4],0);
  assert.equal(get(at(9)).earned[4],100);
  const state=researchState(stages,{stage:9,points:[3000,3000,3000,2000,50]},[3,1]);
  const row=get(state);
  assert.equal(row.earned[4],74);
  assert.equal(row.useful[4],50);
  assert.equal(row.route[1],20);
  assert.equal(get({...state,space:[0,0,0,0,3]}).earned[4],3);
});

test("research I and V count equally, even with legacy sorting",()=>{
  const chains = [[6,0],[0,5]].map(([low,high],i)=>({...chain,minLog:0,id:i+1,
    steps:[{...a,id:i+1,amounts:[0,0,0,low,0,0,0,high]}]}));
  for(const sort of ["sum","priority"]) {
    const rows=researchRows(chains,s,{...options,sort,estimates:{"route:1":{chance:10}}});
    assert.deepEqual(rows.map(r=>r.total),[30,25]);
  }
  assert.equal(researchRows(chains,s,{...options,sort:"4"})[0].total,25);
});
