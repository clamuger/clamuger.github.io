import React, { useEffect, useMemo, useState } from "react";
import { jobs } from "./cosmic.js";
import { bonusPercent, defaultProfile, loadResearchStages, researchRows, researchState, researchTypes } from "./cosmicResearch.js";

export const researchDefaults = () => ({
  job: "烹調", rank: "A級全部", rating: 5, sort: "priority", scope: "route",
  skipHard: true, liveOnly: false, usefulOnly: true, profiles: {},
});

const numeric = (value, min, max) => value === "" ? "" : String(Math.min(max, Math.max(min, Number(value) || 0)));
const time = at => new Date(at).toLocaleTimeString("zh-TW", {hour: "2-digit", minute: "2-digit", hour12: false});
export default function CosmicResearch({ s, save, data, now, alerts }) {
  const [stages, setStages] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const pref = {...researchDefaults(), ...s.research};
  const {job, skipHard, rating, sort, scope, liveOnly, usefulOnly, profiles} = pref;
  const rank = skipHard && pref.rank.startsWith("高難") ? "A級全部" : pref.rank;
  const key = s.world + ":" + job;
  const profile = profiles[key] ?? defaultProfile();
  const update = patch => save({research: {...pref, ...patch}});
  const updateProfile = patch => update({profiles: {...profiles, [key]: {...profile, ...patch}}});
  useEffect(() => {
    let active = true;
    setError("");
    loadResearchStages().then(v => active && setStages(v)).catch(e => active && setError(e.message));
    return () => { active = false; };
  }, [retry]);
  const counts = pref.completed?.[s.world] ?? [0, 0];
  const tiers = ["初級", "中級"];
  function setCount(i, n) {
    const next = [...counts];
    next[i] = n;
    // Every intermediate tool has also finished the novice plan.
    if (next[1] > next[0]) next[1-i] = n;
    update({completed: {...pref.completed, [s.world]: next}});
  }
  const state = stages && researchState(stages, profile, counts);
  const rows = useMemo(() => researchRows(data, s, {job, rank, rating, sort, scope, liveOnly, skipHard,
    usefulOnly: usefulOnly && !!state, state, estimates: profile.estimates, now, alerts}),
    [data, s, stages, Math.floor(now / 1000)]);
  const replacePoint = (i, value) => {
    const points = [...profile.points];
    points[i] = value;
    updateProfile({points});
  };
  const estimate = (id, field, value) => {
    const k = scope + ":" + id;
    updateProfile({estimates: {...profile.estimates, [k]: {...profile.estimates[k], [field]: value}}});
  };
  const setStage = stage => {
    // Keep the already-entered cumulative totals, but never imply a total below
    // the completed stage's verified threshold or above its storage cap.
    const points = stages[stage]?.goal.map((v, i) => Math.max(v, Math.min(stages[stage].cap[i], Number(profile.points[i]) || 0))) ?? [];
    updateProfile({stage, points});
  };
  return (
    <div className="cx-research">
      <div className="cx-panel">
        <div className="cx-row">
          <label>職業 <select aria-label="職業" value={job} onChange={e=>update({job:e.target.value})}>{jobs.map(j=><option key={j}>{j}</option>)}</select></label>
          <label>目前宇宙工具 <select aria-label="目前宇宙工具" value={profile.stage} disabled={!stages}
            onChange={e=>setStage(+e.target.value)}>
              <option value={-1}>尚未設定（顯示原始獎勵）</option>
              {stages?.map((st,i)=><option value={i} key={i}>{st.name}</option>)}
            </select></label>
          {state?.next && <b className="cx-accent">下一階段：{state.next.name}</b>}
          {state && !state.next && <b className="cx-accent">已達繁中服此版本最終階段</b>}
        </div>
        <div className="cx-row">
          {tiers.map((name,i) => <label key={name}>{name}完成數{" "}
            <select aria-label={name+"完成數"} value={counts[i]} onChange={e=>setCount(i,+e.target.value)}>
              {Array.from({length:jobs.length+1},(_,n)=><option key={n} value={n}>{n} 把（+{bonusPercent(n)}%）</option>)}
            </select>
          </label>)}
          {state && <b className="cx-accent" role="status">目前套用{tiers[state.tier]} +{state.bonus}%</b>}
        </div>
        <small>各職業共用。初級填達到 IL720 以上的工具總數，中級填達到 IL750 的總數。中級也計入初級，兩者會自動連動。</small>
        {error ? <p role="alert">階段資料載入失敗：{error} <button onClick={()=>setRetry(retry+1)}>重試</button></p> :
          !stages ? <small>正在校驗工具階段資料…</small> : !state ? <small>選擇目前已取得的工具階段，才能依該階段可取得的資料與缺口推薦任務。</small> :
          <>
            <div className="cx-point-grid">
              {researchTypes.map((t,i)=>{
                const cap=state.stage.cap[i], goal=state.next?.goal[i] ?? state.stage.goal[i];
                return <div key={t} className={state.gap[i]>0?"cx-point needs":"cx-point"}>
                  <label htmlFor={"cx-data-"+i}>研究 {t}</label>
                  <input id={"cx-data-"+i} type="number" min={state.stage.goal[i]} max={cap} step="1"
                    disabled={!cap} value={profile.points[i] ?? state.stage.goal[i]}
                    onChange={e=>replacePoint(i,numeric(e.target.value,0,cap))}
                    onBlur={()=>{if (profile.points[i]!==state.points[i]) replacePoint(i,state.points[i]);}} />
                  <small>{cap? "需求 "+goal.toLocaleString()+" · 上限 "+cap.toLocaleString() : "尚未解鎖"}</small>
                  <strong className={state.gap[i]?"cx-accent":""}>{cap ? state.gap[i] ? "缺 "+state.gap[i].toLocaleString() : "已達標" : "—"}</strong>
                </div>;
              })}
            </div>
            <small>輸入遊戲宇宙研究畫面的累計資料量（預填已完成階段的最低值）。點數滿庫或尚未解鎖時不計入推薦。設定依伺服器與職業保存在此瀏覽器。</small>
            {state.next && state.gap.every(n=>!n) && <p className="cx-accent">下一階段需求已滿足，請先在遊戲內回報資料、升級工具，再更新此處階段。</p>}
          </>}
      </div>
      <div className="cx-panel">
        <div className="cx-row">
          <label>任務等級 <select aria-label="任務等級" value={rank} onChange={e=>update({rank:e.target.value, skipHard: skipHard && !e.target.value.startsWith("高難")})}>
            {["A級全部","A","高難","高難+","B","C","D","全部等級"].map(v=><option key={v}>{v}</option>)}
          </select></label>
          <label>評價 <select aria-label="評價" value={rating} onChange={e=>update({rating:+e.target.value})}>
            <option value={5}>金牌</option><option value={4}>銀牌</option><option value={1}>銅牌</option>
          </select></label>
          <label>計算範圍 <select aria-label="計算範圍" value={scope} onChange={e=>update({scope:e.target.value})}>
            <option value="route">含金牌前置</option><option value="single">只計本關</option>
          </select></label>
          <label>排序 <select aria-label="排序" value={sort} onChange={e=>update({sort:e.target.value})}>
            <option value="priority">缺口加權（V 至 I）</option>
            <option value="rate">每分鐘加權收益</option>
            <option value="sum">有效點數合計</option>
            {[4,3,2,1,0].map(i=><option key={i} value={i}>研究 {researchTypes[i]} ↓</option>)}
          </select></label>
          <label><input type="checkbox" checked={skipHard} onChange={()=>update({skipHard:!skipHard, rank:rank.startsWith("高難")?"A級全部":rank})}/>略過高難及高難＋（含前置）</label>
          <label><input type="checkbox" checked={liveOnly} onChange={()=>update({liveOnly:!liveOnly})}/>僅當前時段</label>
          <label><input type="checkbox" checked={usefulOnly} disabled={!state} onChange={()=>update({usefulOnly:!usefulOnly})}/>只看能補缺口的任務</label>
        </div>
        <small>A 級須已在角色解鎖；普通任務是隨機候選，連續任務需前置金牌。時間、天氣與工程限制依既有預報篩選。金／銀／銅為基礎獎勵 ×5／×4／×1，研究加成僅計入研究點數，依每關各類點數向下取整估算。IL720 升 IL725 依玩家回報沿用初級加成。</small>
        <small>表內以「可補缺口」排序，V ×5、IV ×4、III ×3、II ×2、I ×1。成功率及耗時可自填；每分鐘按所選範圍的加權期望收益估算，未填耗時排最後，未填成功率按 100% 試算。不代表實際成功率。</small>
      </div>
      <div className="cx-row"><b>{job} · {rows.length} 項任務</b><small>研究欄：{state?"可取得／可補缺口（原始值在提示）":"原始獎勵"} · {scope==="route"?"含前置金牌":"單關"}</small></div>
      {!rows.length ? <p>目前無符合條件的任務。可關閉缺口或時段篩選、調整任務等級；若點數已足夠請先升級工具。</p> :
        <div className="cx-research-scroll">
          <table className="cx-research-table">
            <thead><tr><th scope="col">任務／前置</th><th scope="col">開放條件</th>
              {researchTypes.map((t,i)=><th key={t} scope="col" className={state?.gap[i]?"cx-accent":""}><button aria-label={"按研究 "+t+" 排序"} onClick={()=>update({sort:String(i)})}>{t}{sort===String(i)?" ↓":""}</button></th>)}
              <th scope="col">加權收益</th><th scope="col">耗時（分）</th><th scope="col">成功率 %</th><th scope="col">收益／分</th>
            </tr></thead>
            <tbody>{rows.map(r=><tr key={r.m.id}>
              <td><b>{r.m.rank} · {r.m.name.replace(/^【高難\+?】/,"")}</b>
                {r.prefix.length>1 && <details><summary>第 {r.prefix.length} 關 · 查看前置</summary><ol>{r.prefix.slice(0,-1).map(m=><li key={m.id}>{m.name}（須金牌）</li>)}</ol></details>}
                <small>票據 {r.amounts[0]} · 宇宙信用 {r.amounts[1]} · 星球信用 {r.amounts[2]}（本關）</small>
              </td>
              <td>{r.c.type==="一般"?"一般／隨機":r.c.label}<small className={r.live?"cx-accent":""}>{r.c.type==="一般"?"依遊戲清單":r.live?"開放中":r.window?"下次 "+time(r.window.start):"24 小時內未預報"}</small></td>
              {r.raw.map((v,i)=><td key={i} className={r.useful[i]&&state?"cx-accent":""} title={"原始 "+v+(state?"；可取得 "+r.earned[i]+"；可補缺口 "+r.useful[i]:"")}>
                {state && v ? <>{r.earned[i]} <small>{r.useful[i]} 有效</small>{r.earned[i]!==v&&<small>原 {v}</small>}</>:v||"—"}</td>)}
              <td>{Math.round(r.score*10)/10}</td>
              <td><input type="number" aria-label={r.m.name+" 耗時（分）"} min="0.1" max="180" step="0.1" placeholder="—" value={profile.estimates[scope+":"+r.m.id]?.minutes ?? ""} onChange={e=>estimate(r.m.id,"minutes",numeric(e.target.value,0,180))}/></td>
              <td><input type="number" aria-label={r.m.name+" 成功率"} min="0" max="100" step="1" placeholder="100" value={profile.estimates[scope+":"+r.m.id]?.chance ?? ""} onChange={e=>estimate(r.m.id,"chance",numeric(e.target.value,0,100))}/></td>
              <td>{r.rate==null?"—":r.rate.toFixed(1)}</td>
            </tr>)}</tbody>
          </table>
        </div>}
      <small>資料：<a href="https://github.com/thewakingsands/ffxiv-datamining-tc/tree/8adc04cbe4eb469017025a80d9a439451805523d" target="_blank" rel="noreferrer">固定版繁中 WKS 資料</a>。工具階段影響可取得資料，不等於任務永久解鎖；畫面無法讀取角色實際隨機清單、前置完成狀態或裝備。</small>
    </div>
  );
}
