export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="h-10 w-64 animate-pulse rounded-ctl bg-raised" />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="aspect-[860/540] animate-pulse rounded-card bg-raised" />
        <div className="space-y-6">
          <div className="h-32 animate-pulse rounded-card bg-raised" />
          <div className="h-28 animate-pulse rounded-card bg-raised" />
          <div className="h-28 animate-pulse rounded-card bg-raised" />
        </div>
      </div>
    </div>
  );
}
