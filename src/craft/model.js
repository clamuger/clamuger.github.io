import { read } from "../ventures.js";

export const shirt = {
  name: "雀翎巧匠襯衫 · 裁縫 #37452", jobLevel:100, progress:10080, quality:19000,
  durability:70, progressDiv:170, qualityDiv:150, progressMod:90, qualityMod:75,
  minCraft:5380, minControl:4650, initial:0, cap:9500, canHq:true
};

export function recipe(r, l, name) {
  const value = (i,j) => Math.floor(l[i]*r[j]/100);
  const quality = value(5,28);
  return {
    name: name+" · "+["刻木","鍛鐵","鑄甲","雕金","製革","裁縫","鍊金","烹調"][r[2]]+" #"+r[0],
    jobLevel:+l[1], progress:value(4,27), quality, durability:value(10,29),
    progressDiv:+l[6], qualityDiv:+l[7], progressMod:+l[8], qualityMod:+l[9],
    canHq:r[38]==="True", minCraft:+r[31], minControl:+r[32], initial:0, cap:Math.floor(quality*r[26]/100)
  };
}

export async function catalog() {
  const names = {}, levels = {}, rows = [];
  await Promise.all([
    read("Item", r=>names[r[0]]=r[10]),
    read("RecipeLevelTable", r=>levels[r[0]]=r),
    read("Recipe", r=>{ if (+r[5] && r[43]==="False" && r[44]==="False") rows.push(r); })
  ]);
  return rows.filter(r=>names[r[5]] && levels[r[3]])
    .map(r=>recipe(r,levels[r[3]],names[r[5]]))
    .filter(r=>r.progress && r.durability && r.jobLevel);
}

export function check(v) {
  if(v.guarantee && (!v.canHq || !v.quality)) return "確保 HQ 只適用於可製作 HQ 的一般配方，請確認配方或關閉此選項。";
  const gaps = [["作業精度", v.minCraft-v.craftsmanship],["加工精度",v.minControl-v.control]]
    .filter(([,d])=>d>0).map(([k,d])=>k+" 還差 "+d);
  if(gaps.length) return gaps.join("、");
  if(v.initial > (v.cap ?? v.quality)) return "初期品質超過上限";
}
