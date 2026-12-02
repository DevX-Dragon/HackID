"use client";
import { useState } from "react";
import { IdCard } from "@/components/card/id-card";
import { CardFrame } from "@/components/card/card-frame";
import { cn } from "@/lib/utils";
import type { CardData, CardTemplate } from "@/types";

const templates: { id: CardTemplate; label: string }[] = [
  { id: "classic", label: "Classic" },
  { id: "developer", label: "Developer" },
  { id: "minimal", label: "Minimal" },
  { id: "creative", label: "Creative" }
];
const accents = ["#ec3750", "#ff8c37", "#33d6a6", "#338eda", "#a633d6"];

export function HeroCard({ data }: { data: CardData }) {
  const [template, setTemplate] = useState<CardTemplate>("classic");
  const [accent, setAccent] = useState("#ec3750");
  const [dark, setDark] = useState(false);
  const settings = { ...data.settings, template, accent_color: accent, theme: dark ? ("dark" as const) : ("light" as const) };

  return (
    <div className="w-full">
      <div className="animate-deal rotate-[-2deg] drop-shadow-[0_40px_50px_rgba(31,45,61,0.28)] transition-transform duration-500 hover:rotate-0">
        <CardFrame>
          <IdCard data={data} settings={settings} />
        </CardFrame>
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Card template">
          {templates.map((t) => (
            <button
              key={t.id}
              onClick={() => setTemplate(t.id)}
              aria-pressed={template === t.id}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors",
                template === t.id ? "bg-ink text-bg" : "bg-raised text-sub hover:text-ink"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2" role="group" aria-label="Accent color">
          {accents.map((c) => (
            <button
              key={c}
              onClick={() => setAccent(c)}
              aria-label={`Accent ${c}`}
              aria-pressed={accent === c}
              className={cn("h-7 w-7 rounded-full ring-offset-2 ring-offset-bg transition", accent === c && "ring-2 ring-ink")}
              style={{ background: c }}
            />
          ))}
        </div>
        <button onClick={() => setDark((d) => !d)} className="text-sm font-semibold text-sub hover:text-ink">
          {dark ? "Light card" : "Dark card"}
        </button>
      </div>
    </div>
  );
}
