import { redirect } from "next/navigation";

export default function Callback({ searchParams }: { searchParams: Record<string, string> }) {
  const qs = new URLSearchParams(searchParams).toString();
  redirect(`/api/auth/hackclub/callback${qs ? `?${qs}` : ""}`);
}
