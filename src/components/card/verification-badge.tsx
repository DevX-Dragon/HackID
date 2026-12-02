import { BadgeCheck, Clock, Ban, ShieldQuestion } from "lucide-react";
import { cn } from "@/lib/utils";
import type { VerificationDisplay } from "@/types";

export const statusStyle: Record<VerificationDisplay, { label: string; color: string; Icon: typeof BadgeCheck }> = {
  verified: { label: "Verified", color: "#1c9f7a", Icon: BadgeCheck },
  pending: { label: "Pending", color: "#d97706", Icon: Clock },
  not_verified: { label: "Not verified", color: "#6b7a90", Icon: ShieldQuestion },
  revoked: { label: "Revoked", color: "#dc2626", Icon: Ban }
};

export function VerificationBadge({ status, size = "md", className }: { status: VerificationDisplay; size?: "sm" | "md" | "lg"; className?: string }) {
  const s = statusStyle[status];
  const sizes = { sm: "text-xs px-2.5 py-1 gap-1", md: "text-sm px-3 py-1.5 gap-1.5", lg: "text-lg px-5 py-2.5 gap-2" };
  const icon = { sm: 14, md: 16, lg: 24 };
  return (
    <span
      className={cn("inline-flex items-center rounded-full font-semibold", sizes[size], className)}
      style={{ color: s.color, backgroundColor: `${s.color}1f`, boxShadow: `inset 0 0 0 1.5px ${s.color}55` }}
    >
      <s.Icon size={icon[size]} aria-hidden />
      {s.label}
    </span>
  );
}
