import { current } from "./update.js";

// Keep newest releases first. Entries before versioning use dates only.
const entries = [
  { version: "1.3.11", date: "2027-01-02", changes: ["時尚品鑑的裝備名稱旁新增複製按鈕，週清單、搭配和衣櫃都能直接複製繁中名稱。"] },
  { version: "1.3.10", date: "2027-01-02", changes: ["時尚品鑑改為分欄週報，並列裝備提示、精準染色、100 分與 80 分搭配，新增評分倒數。"] },
  { version: "1.3.8", date: "2027-01-02", changes: ["時尚品鑑新增本週頁面與取得方式圖示，開頁和切換週次自動顯示繁中服市價。"] },
  { version: "1.3.7", date: "2027-01-02", changes: ["雇員最佳解移除日均銷量上限，下限維持預設 500。"] },
  { version: "1.3.6", date: "2027-01-02", changes: ["軍票最佳變現移除日均銷量上限，保留下限，預設為 20。"] },
  { version: "1.3.5", date: "2027-01-02", changes: ["軍票最佳變現簡化為每千軍票收益排行，移除持有軍票、可換數量、剩餘軍票及預估收益，日均銷量下限預設為 20。"] },
  { version: "1.3.4", date: "2027-01-01", changes: ["時尚品鑑移除常用裝備排行，保留所選週清單與我的衣櫃。"] },
  { version: "1.3.3", date: "2027-01-01", changes: ["時尚品鑑新增常用裝備排行，100 分可切換攻略原始方案與衣櫃推薦方案，補上第 466 週原始搭配。"] },
  { version: "1.3.2", date: "2027-01-01", changes: ["時尚品鑑未確認的題目與提示保留英文，衣櫃只收藏裝備，清單和查價按鈕標示所選週次。"] },
  { version: "1.3.1", date: "2027-01-01", changes: ["時尚品鑑新增裝備灰機連結、第 466 週繁中題目及染劑取得參考，外部連結改為另開分頁。"] },
  { version: "1.3.0", date: "2027-01-01", changes: ["新增潛水艇開圖助手，記錄主線進度、比較普通零件航線並預留收船緩衝。"] },
  { version: "1.2.12", date: "2026-12-31", changes: ["宇宙工具升級改按有效點數合計排序，I～V 每點等值，成功率只用於估算每分鐘點數。"] },
  { version: "1.2.11", date: "2026-12-31", changes: ["宇宙工具升級可填初級與中級完成數，依工具階段自動估算研究加成與每分鐘收益。"] },
  { version: "1.2.10", date: "2026-12-31", changes: ["宇宙工具升級預設略過高難、高難＋及需要高難前置的任務，可取消勾選。"] },
  { version: "1.2.8", date: "2026-12-31", changes: ["宇宙探索新增工具升級模式，可依職業、工具階段、研究缺口及建設進度篩選並排序 A 級任務，支援自填耗時與成功率。"] },
  { version: "1.2.3", date: "2026-12-31", changes: ["高難＋預報可按伺服器與星球設定建設進度，隱藏未開放任務並暫停相關提醒。"] },
  { version: "1.2.2", date: "2026-12-31", changes: ["高難＋預報移除職業表格，保留時間軸、任務庫與職業篩選。"] },
  { version: "1.2.1", date: "2026-12-31", changes: ["宇宙探索只預報高難＋，列出首關接取時段、前置金牌門檻和各評價票據。"] },
  { version: "1.2.0", date: "2026-12-29", changes: ["新增時尚品鑑，可依衣櫃收藏搭配 80 分與 100 分方案，查看歷週裝備與染色。"] },
  {
    version: "1.1.1",
    date: "2026-12-29",
    changes: [
      "工具網址變短了！例如軍票最佳變現可以直接分享 /seals，舊書籤也能繼續使用。",
    ],
  },
  {
    version: "1.1.0",
    date: "2026-12-29",
    changes: [
      "新增軍票最佳變現，依繁中服行情比較每千軍票收益與 NPC 商店直售價。",
      "可依軍團、軍銜、銷量、價差與持有軍票篩選，並切換計價基準及市場稅。",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-29",
    changes: [
      "工具箱和星曆手帳現在會顯示版號。點開開發者日誌，就能查看歷次更新。",
      "有新版時，頁面會提醒你重新整理。手邊的工作還沒完成，可以先選「稍後」。",
    ],
  },
  {
    date: "2026-12-29",
    changes: [
      "魔晶石行情可切換最低在售價與最近成交價，並以底色標示日均銷量。",
      "新增宇宙探索預報，可查看天氣、任務倒數與事件紀錄，並設定提醒。",
      "查詢行情或下載繁中資料遇到暫時性連線錯誤時，會自動重試。",
    ],
  },
  {
    date: "2026-12-27",
    changes: [
      "星曆手帳支援手動排序、封存心願，也能從任務庫挑選要追蹤的事項。",
    ],
  },
];

class ReleaseLog extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host { display:block; color:#bbcede; font:14px/1.6 system-ui,sans-serif }
        button { font:inherit; color:inherit; cursor:pointer; background:none; border:0;
          display:flex; gap:10px; align-items:center; min-height:40px; padding:0 6px; border-radius:6px }
        button:hover, button:focus-visible { background:#253f58; color:white }
        small { color:#85dfca; font:13px ui-monospace,monospace }
        dialog { width:min(32rem,90vw); max-height:80dvh; box-sizing:border-box;
          padding:0; color:#e8eef6; background:#152334; border:1px solid #40566e;
          border-radius:16px; box-shadow:0 24px 80px #0008; overscroll-behavior:contain }
        dialog::backdrop { background:#050b15bd }
        header { display:flex; align-items:center; justify-content:space-between; padding:12px 20px;
          position:sticky; top:0; background:#1c3045; border-bottom:1px solid #40566e }
        h2 { font-size:19px; margin:0 }
        article { margin:0 22px; padding:18px 0 }
        article + article { border-top:1px solid #33485c }
        strong { color:#85dfca; font-size:16px; margin-right:12px }
        time { color:#bbcede; font-variant-numeric:tabular-nums }
        ul { padding-left:20px; margin:8px 0 0 }
        li + li { margin-top:6px }
        li::marker { color:#85dfca }
      </style>
      <button aria-haspopup="dialog">開發者日誌 <small></small></button>
      <dialog aria-labelledby="title">
        <header><h2 id="title">開發者日誌</h2><button autofocus>關閉 ✕</button></header>
        ${entries.map(({version, date, changes}) => `
          <article>
            ${version ? `<strong>v${version}</strong>` : ""}
            <time>${date}</time>
            <ul>${changes.map(change => `<li>${change}</li>`).join("")}</ul>
          </article>`).join("")}
      </dialog>`;
    const dialog = root.querySelector("dialog");
    root.querySelector("small").textContent = current === "0" ? "開發中" : "v" + current;
    root.querySelector("button").onclick = () => {
      dialog.showModal();
      dialog.scrollTop = 0;
    };
    dialog.querySelector("button").onclick = () => dialog.close();
  }
}
customElements.define("release-log", ReleaseLog);

