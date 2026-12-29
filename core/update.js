import { isNewer } from "./version.js";
export const current = document.documentElement.dataset.release;
// The refresh request bypasses cached HTML. Keep the shareable URL clean.
const address = new URL(location.href);
if (address.searchParams.has("v")) {
  address.searchParams.delete("v");
  history.replaceState(history.state, "", address);
}
let checking = false;

async function checkVersion() {
  if (document.hidden || checking) return;
  checking = true;
  try {
    const response = await fetch("/version.json?t=" + Date.now(), {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return;
    const { version } = await response.json();
    if (!isNewer(version, current)) return;
    showUpdate(version);
    clearInterval(timer);
    document.removeEventListener("visibilitychange", checkVersion);
  } catch {
    // Offline or mid-deployment. Retry on the next check.
  } finally {
    checking = false;
  }
}

function showUpdate(version) {
  const notice = document.createElement("div");
  notice.setAttribute("role", "status");
  notice.style.cssText = `
    position:fixed; bottom:16px; left:50%; transform:translateX(-50%); z-index:10000;
    display:flex; gap:12px; align-items:center; flex-wrap:wrap; justify-content:center;
    width:max-content; max-width:calc(100% - 24px); padding:12px 16px;
    background:#192737; color:#e8eef6; border:1px solid #85dfca;
    border-radius:12px; box-shadow:0 6px 24px #0008;`;
  const refresh = document.createElement("button");
  refresh.textContent = "重新整理";
  refresh.style.cssText = "background:#85dfca;color:#10222b;font-weight:600";
  refresh.onclick = () => {
    const url = new URL(location.href);
    url.searchParams.set("v", version);
    location.replace(url);
  };
  const later = document.createElement("button");
  later.textContent = "稍後";
  later.onclick = () => notice.remove();
  notice.append(`網站已更新（v${current} → v${version}），請重新整理。`, refresh, later);
  document.body.append(notice);
}

let timer;
if (current && current !== "0") {
  timer = setInterval(checkVersion, 5 * 60 * 1000);
  document.addEventListener("visibilitychange", checkVersion);
  checkVersion();
}
