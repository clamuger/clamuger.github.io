import { buildSettings } from "./sim/settings.ts";
import { simulate } from "./sim/sim.ts";
import { minimumQuality } from "./minimum.js";
import { solve } from "./solver/solver.ts";
import { ACTION_KEYS, defaultWait } from "./sim/actions.ts";
import names from "./names.json";
import { check } from "./model.js";

export function run(v) {
  if(check(v)) throw Error(check(v));
  // Inputs already include food, specialist bonuses and recipe factors.
  const {settings:s} = buildSettings({rlvls:[v]}, {rlvl:0,ing:[],df:100,pf:100,qf:100}, v);
  s.initialQuality=v.initial;
  s.guarantee=!!v.guarantee;
  if(s.guarantee && s.baseQuality<4) throw Error("請核對品質係數，基礎品質過低。");
  const result=solve(s,{timeLimitMs:v.seconds*1000,frontierLimit:180000});
  if(!result.actions.length) throw Error(result.optimal?"找不到可完工的組合":"限時內未找到完工解，請延長搜尋時間");
  const {steps,final}=simulate(result.actions,s);
  if(final.prog<s.maxProgress || steps.some(x=>x.error)) throw Error("巨集驗證失敗");
  const minimum=s.guarantee ? minimumQuality(result.actions,s) : null;
  if(s.guarantee && !(minimum >= s.maxQuality)) {
    const gap=s.maxQuality-minimum;
    const hint=v.initial+gap<=(v.cap??v.quality)
      ? "可將初期品質提高至 "+(v.initial+gap)+" 再試。"
      : "請提高能力、CP 或延長搜尋時間。";
    throw Error("未找到確保 HQ 的巨集。候選解最低品質 "+minimum+" / "+s.maxQuality+"，還差 "+gap+"。"+hint);
  }
  const blocks=[];
  for(let i=0;i<steps.length;i+=15) {
    blocks.push(steps.slice(i,i+15).map(({action:a})=>{
      const name=names[ACTION_KEYS[a]];
      if(!name) throw Error("缺少技能譯名");
      return '/ac "' + name + '" <wait.'+defaultWait(a)+'>';
    }).join("\n"));
  }
  return {blocks,minimum,final,optimal:result.optimal,count:steps.length,time:result.seconds,
    bp:s.baseProgress,bq:s.baseQuality};
}
