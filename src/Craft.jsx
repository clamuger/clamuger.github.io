import React, { useState, useRef, useEffect } from "react";
import { shirt, catalog, check } from "./craft/model.js";

const stats = {level:100, craftsmanship:5380, control:4650, cp:600, guarantee:false, manipulation:false, seconds:5};
const fields = [
  ["level","職業等級",1,100], ["craftsmanship","作業精度"], ["control","加工精度"], ["cp","製作力 CP",0,1500],
  ["jobLevel","配方職業等級",1,100], ["progress","所需進展"], ["quality","品質上限",0],
  ["durability","耐久",1,100], ["minCraft","最低作業精度",0], ["minControl","最低加工精度",0],
  ["progressDiv","進展除數"], ["qualityDiv","品質除數"], ["progressMod","進展修正 %"], ["qualityMod","品質修正 %"]
];

export default function Craft() {
  const [v,set]=useState({...stats,...shirt});
  const [items,list]=useState([]);
  const [query,search]=useState("");
  const [status,message]=useState("");
  const [busy,start]=useState(false);
  const [out,show]=useState(null);
  const [copy,mark]=useState("");
  const worker=useRef(null);
  useEffect(()=>()=>worker.current?.terminate(),[]);
  function stop(result=null) {
    worker.current?.terminate();
    start(false);
    show(result);
    mark("");
  }
  function change(patch) {
    stop();
    set({...v,...patch});
  }
  function field([key,label,min=1,max=100000]) {
    const custom=fields.slice(4).some(([k])=>k===key);
    return <label key={key}>{label}
      <input type="number" min={min} max={max} required value={v[key]}
        onChange={e=>change({...(custom?{name:"自訂配方",cap:null,canHq:v.cap==null && v.canHq}:{}),
          [key]:e.target.value===""?"":Number(e.target.value)})}/>
    </label>;
  }
  async function load() {
    message("載入繁中資料中…");
    try { list(await catalog()); message(""); }
    catch { message("載入失敗，請重試或手動填寫。"); }
  }
  function calculate(e) {
    e.preventDefault();
    stop();
    if(check(v)) return;
    start(true);
    const w=worker.current=new Worker(new URL("./craft/worker.js",import.meta.url),{type:"module"});
    w.onmessage=e=>stop(e.data);
    w.onerror=()=>stop({error:"求解器載入失敗，請重新整理。"});
    w.postMessage(v);
  }
  const matches=query.trim()?items.filter(i=>i.name.includes(query.trim())).slice(0,20):[];
  return <div className="craft">
    <h1>製作巨集 <small className="craft-beta">Beta 測試</small></h1>
    <p><strong>產生的巨集尚未經遊戲內實測。</strong>請先用「練習製作」確認結果，再正式製作。</p>
    <p>一般配方 · 預設按通常狀態求解，先求完工，再提高品質、縮短步數與時間。</p>
    <form onSubmit={calculate}>
      <section>
        <h2>職業能力</h2>
        <p>預填為示範值，請改成含食物、藥品與專家加成的面板數值。</p>
        <div className="numbers">{fields.slice(0,4).map(field)}</div>
        <label><input type="checkbox" checked={v.manipulation} onChange={e=>change({manipulation:e.target.checked})}/> 已學會掌握（Lv.65 職業任務）</label>
      </section>
      <section>
        <h2>{v.name}</h2>
        <button type="button" onClick={()=>change(shirt)}>套用 IL750 襯衫</button>{" "}
        {!items.length?<button type="button" disabled={status.includes("…")} onClick={load}>載入繁中配方搜尋</button>:
          <input type="search" placeholder="物品名稱或配方編號" aria-label="搜尋配方" value={query} onChange={e=>search(e.target.value)}/>}
        {status}
        {query.trim() && <div className="choices">{matches.length?matches.map(i=>
          <button type="button" key={i.name} onClick={()=>{change(i);search("");}}>{i.name}</button>):"找不到一般配方"}</div>}
        <p>可手動修改。請自行確認配方解鎖與職業限制。換配方後請重新填入遊戲顯示的初期品質。</p>
        <div className="numbers">{fields.slice(4,10).map(field)}
          {field(["initial","初期品質",0,v.cap??v.quality])}</div>
        <details open={v.name==="自訂配方"}>
          <summary>配方係數 · 自訂時請核對 RecipeLevelTable</summary>
          <div className="numbers">{fields.slice(10).map(field)}</div>
        </details>
      </section>
      <section>
        <label><input type="checkbox" checked={v.guarantee} onChange={e=>change({guarantee:e.target.checked})}/> <strong>確保 HQ</strong></label>
        <p>只提供最差狀態下仍能滿品質完工的巨集。需輸入正確數值，並成功執行每一步。</p>
        {v.guarantee && v.cap==null && <label><input type="checkbox" checked={v.canHq} onChange={e=>change({canHq:e.target.checked})}/> 已確認自訂配方為可製作 HQ 的一般配方</label>}
      </section>
      {check(v)&&<p role="alert">{check(v)}</p>}
      <select aria-label="搜尋時間" value={v.seconds} onChange={e=>change({seconds:+e.target.value})}>
        {[2,5,15,60].map(t=><option key={t} value={t}>搜尋 {t} 秒</option>)}
      </select>{" "}
      <button disabled={busy||!!check(v)} className="solve">{busy?"求解中…":"產生巨集"}</button>{" "}
      {busy&&<button type="button" onClick={()=>stop()}>取消</button>}
    </form>
    <div aria-live="polite">
      {out?.error && <p role="alert">{out.error}</p>}
      {out?.blocks && <section>
        <h2>{out.minimum!=null?"確保 HQ · 最低品質 "+out.minimum+" / "+v.quality:out.optimal?"已證明最佳":"限時最佳 · 尚未證明最優"} · {out.count} 步 / {out.time} 秒</h2>
        <p>進展 {Math.min(v.progress,out.final.prog)} / {v.progress}　品質 {Math.min(v.quality,out.final.qual)} / {v.quality}　剩餘 CP {out.final.cp}</p>
        <p>基礎進展 {out.bp} · 基礎品質 {out.bq} · 請依序執行各段</p>
        {out.blocks.map((block,i)=><div key={i}>
          <button onClick={async()=>{
            try { await navigator.clipboard.writeText(block); mark("已複製第 "+(i+1)+" 段"); }
            catch { mark("請手動選取文字複製"); }
          }}>複製第 {i+1} 段</button>
          <pre>{block}</pre>
        </div>)}
        {copy}
      </section>}
    </div>
    <p>求解器源自 <a target="_blank" rel="noopener noreferrer" href="https://github.com/papa2415/FF14Explore">FF14Explore</a> 與 Raphael · <a target="_blank" rel="noopener noreferrer" href={import.meta.env.BASE_URL+"licenses/NOTICE"}>來源聲明</a> · <a target="_blank" rel="noopener noreferrer" href={import.meta.env.BASE_URL+"licenses/LICENSE"}>Apache 2.0</a></p>
  </div>;
}
import "./craft.css";
