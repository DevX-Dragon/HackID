"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function LoginButton({ disabled }: { disabled?: boolean }) {
  const [loading, setLoading] = useState(false);
  return (
    <Button
      size="lg"
      className="w-full"
      disabled={disabled || loading}
      onClick={() => {
        setLoading(true);
        window.location.href = "/api/auth/hackclub";
      }}
    >
      {loading ? <Loader2 className="animate-spin" size={20} /> : <img src="/brand/flag-standalone.svg" alt="" className="h-5 w-auto rounded bg-white p-0.5" />}
      Sign in with Hack Club
    </Button>
  );
}
