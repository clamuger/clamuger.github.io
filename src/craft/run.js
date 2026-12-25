import { buildSettings } from "./sim/settings.ts";
import { simulate } from "./sim/sim.ts";
import { solve } from "./solver/solver.ts";
import { ACTION_KEYS, defaultWait } from "./sim/actions.ts";
import names from "./names.json";
import { check } from "./model.js";

export function run(v) {
  if(check(v)) throw Error(check(v));
  // Inputs already include food, specialist bonuses and recipe factors.
  const {settings:s} = buildSettings({rlvls:[v]}, {rlvl:0,ing:[],df:100,pf:100,qf:100}, v);
  s.initialQuality=v.initial;
  const result=solve(s,{timeLimitMs:v.seconds*1000,frontierLimit:180000});
  if(!result.actions.length) throw Error(result.optimal?"找不到可完工的組合":"限時內未找到完工解，請延長搜尋時間");
  const {steps,final}=simulate(result.actions,s);
  if(final.prog<s.maxProgress || steps.some(x=>x.error)) throw Error("巨集驗證失敗");
  const blocks=[];
  for(let i=0;i<steps.length;i+=15) {
    blocks.push(steps.slice(i,i+15).map(({action:a})=>{
      const name=names[ACTION_KEYS[a]];
      if(!name) throw Error("缺少技能譯名");
      return '/ac "' + name + '" <wait.'+defaultWait(a)+'>';
    }).join("\n"));
  }
  return {blocks,final,optimal:result.optimal,count:steps.length,time:result.seconds,
    bp:s.baseProgress,bq:s.baseQuality};
}
