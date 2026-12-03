console.log("SUPABASE_URL:", JSON.stringify(process.env.NEXT_PUBLIC_SUPABASE_URL));

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { mustEnv } from "./env";

let client: SupabaseClient | null = null;

export function db(): SupabaseClient {
  client ??= createClient(mustEnv("NEXT_PUBLIC_SUPABASE_URL"), mustEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  return client;
}

export function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error || res.data === null) throw new Error(`${what}: ${res.error?.message ?? "no data"}`);
  return res.data;
}
