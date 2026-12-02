"use client";
import { useEffect, useState } from "react";

export function useAvatarData(enabled: boolean, version: string | null) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    fetch("/api/me/avatar-image")
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => {
        if (!blob || !alive) return;
        const reader = new FileReader();
        reader.onload = () => alive && setSrc(reader.result as string);
        reader.readAsDataURL(blob);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [enabled, version]);
  return src;
}
