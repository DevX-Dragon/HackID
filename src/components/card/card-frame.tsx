"use client";
import { useEffect, useRef, useState } from "react";
import { CARD_H, CARD_W } from "./id-card";

export function CardFrame({ vertical, children, className }: { vertical?: boolean; children: React.ReactNode; className?: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  const w = vertical ? CARD_H : CARD_W;
  const h = vertical ? CARD_W : CARD_H;

  useEffect(() => {
    const el = outer.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / w);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [w]);

  return (
    <div ref={outer} className={className} style={{ width: "100%", height: h * scale, position: "relative" }}>
      <div style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "top left", position: "absolute", left: 0, top: 0 }}>
        {children}
      </div>
    </div>
  );
}
