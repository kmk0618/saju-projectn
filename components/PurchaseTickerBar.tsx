"use client";

import { useEffect, useState } from "react";

const TIMES = ["오늘", "오늘", "오늘", "오늘", "방금", "방금"];
const NAMES = ["김**", "박**", "최**", "이**", "한**", "송**", "민**", "임**"];

export function PurchaseTickerBar({ title }: { title: string }) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 6200);
    return () => clearInterval(id);
  }, []);

  const tLabel = TIMES[(tick * 3 + title.length) % TIMES.length];
  const name = NAMES[(tick * 5 + title.length) % NAMES.length];

  return (
    <div className="sl-ticker">
      <div className="sl-ticker-in">
        <span className="sl-ticker-dot" />
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {tLabel} {name}님이 {title}을(를) 확인했어요
        </span>
      </div>
    </div>
  );
}
