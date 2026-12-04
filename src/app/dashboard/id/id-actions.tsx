"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, Download, Loader2, Paintbrush, QrCode, Share2, Wallet } from "lucide-react";
import { toPng } from "html-to-image";
import { CardFrame } from "@/components/card/card-frame";
import { CARD_H, CARD_W, IdCard } from "@/components/card/id-card";
import { useAvatarData } from "@/components/card/use-avatar-data";
import { Button, linkButtonClass } from "@/components/ui/button";
import type { CardData } from "@/types";

export function IdActions({ card, publicUrl, walletEnabled = false }: { card: CardData; publicUrl: string; walletEnabled?: boolean }) {
  const [apple, setApple] = useState(false);
  useEffect(() => setApple(/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)), []);
  const avatar = useAvatarData(!!card.avatarUrl, card.avatarUrl);
  const data = { ...card, avatarUrl: card.avatarUrl ? avatar : null };
  const exportRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const vertical = card.settings.layout === "vertical";

  async function download() {
    if (!exportRef.current) return;
    setBusy(true);
    setError(null);
    try {
      await document.fonts.ready;
      const png = await toPng(exportRef.current, { pixelRatio: 2, cacheBust: true, width: vertical ? CARD_H : CARD_W, height: vertical ? CARD_W : CARD_H });
      const a = document.createElement("a");
      a.href = png;
      a.download = `hackid-${card.username}.png`;
      a.click();
    } catch {
      setError("Couldn't render the image. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(publicUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function share() {
    if (navigator.share) {
      await navigator.share({ title: `${card.displayName} on HackID`, url: publicUrl }).catch(() => {});
    } else {
      await copy();
    }
  }

  return (
    <div className="space-y-6">
      <CardFrame vertical={vertical} className="mx-auto max-w-[720px] drop-shadow-[0_30px_40px_rgba(31,45,61,0.25)]">
        <IdCard data={data} />
      </CardFrame>

      <div className="flex flex-wrap gap-3">
        <Button onClick={download} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" size={18} /> : <Download size={18} aria-hidden />} Download PNG
        </Button>
        <Button variant="secondary" onClick={share}>
          <Share2 size={18} aria-hidden /> Share
        </Button>
        <Button variant="secondary" onClick={copy}>
          {copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />} {copied ? "Copied" : "Copy profile link"}
        </Button>
        {walletEnabled && apple && (
          <a href="/api/wallet/pass" className={linkButtonClass("primary")}>
            <Wallet size={18} aria-hidden /> Add to Apple Wallet
          </a>
        )}
        <Link href="/dashboard/checkin" className={linkButtonClass("secondary")}>
          <QrCode size={18} aria-hidden /> Event check-in code
        </Link>
        <Link href="/dashboard/customize" className={linkButtonClass("ghost")}>
          <Paintbrush size={18} aria-hidden /> Customize
        </Link>
      </div>
      {error && <p role="alert" className="text-sm text-red">{error}</p>}
      <p className="text-sm text-sub">
        The profile link only works once your profile is public. Downloaded cards say &quot;Community-built. Not an official Hack Club credential.&quot;
      </p>

      <div aria-hidden style={{ position: "fixed", left: -10000, top: 0 }}>
        <IdCard ref={exportRef} data={data} />
      </div>
    </div>
  );
}
