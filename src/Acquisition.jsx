import React from "react";
import { sources } from "./fashion-sources.js";

const paths = {
  兌換: "M3 7h17l-4-4m5 14H4l4 4",
  副本: "M4 21V10a8 8 0 0 1 16 0v11M2 21h20M9 21V11a3 3 0 0 1 6 0v10",
  商店: "M3 10l2-6h14l2 6M3 10q3 5 6 0 3 5 6 0 3 5 6 0M5 13v8h14v-8M10 21v-5h4v5",
  製作: "M3 19L14 8l3 3L6 22zM9 5l3-3 9 9-3 3z",
  任務: "M12 2l9 10-9 10-9-10zM12 8v5m0 3h.01",
  寶箱: "M3 11V8q0-4 4-4h10q4 0 4 4v12H3zM3 11h18M11 10h2v4h-2z",
  商城: "M4 8h16l1 13H3zM8 10V6a4 4 0 0 1 8 0v4",
  活動: "M5 21V3l14 5-14 6",
  絕版: "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M5 5l14 14",
  待查: "M8 8a4 4 0 1 1 6 3.5q-2 1-2 4m0 4h.01",
};
export default function Acquisition({id, kinds}) {
  const [types, detail] = sources.get(id) ?? [kinds?.filter(k => Object.hasOwn(paths,k))];
  return <div className="fr-source">
    {(types?.length ? types : ["待查"]).map(type =>
      <span key={type} className="fr-kind">
        <svg width="15" height="15" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={paths[type]} /></svg>
        {type}
      </span>
    )}
    {detail && <span>{detail}</span>}
  </div>;
}
