import { cn } from "@/lib/utils";

export function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("rounded-card bg-surface shadow-card p-6 sm:p-8", className)}>{children}</section>;
}

export function Notice({
  tone = "info",
  title,
  children
}: {
  tone?: "info" | "warn" | "error" | "ok";
  title: string;
  children?: React.ReactNode;
}) {
  const tones = {
    info: "border-blue/40 bg-blue/10",
    warn: "border-orange/50 bg-orange/10",
    error: "border-red/50 bg-red/10",
    ok: "border-green/50 bg-green/10"
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-ctl border p-4", tones[tone])}>
      <div className="font-semibold">{title}</div>
      {children ? <div className="mt-1 text-sm text-sub">{children}</div> : null}
    </div>
  );
}
