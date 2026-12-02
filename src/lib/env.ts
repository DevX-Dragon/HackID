const required = [
  "HCA_CLIENT_ID",
  "HCA_CLIENT_SECRET",
  "HCA_REDIRECT_URI",
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SESSION_SECRET",
  "ENCRYPTION_KEY"
] as const;

export function missingConfig(): string[] {
  return required.filter((k) => !process.env[k]);
}

export function isConfigured() {
  return missingConfig().length === 0;
}

export function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function mustEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new ConfigError(name);
  return v;
}

export class ConfigError extends Error {
  constructor(public variable: string) {
    super(`Missing environment variable ${variable}`);
  }
}

export const isProd = () => process.env.NODE_ENV === "production";
export const usePkce = () => process.env.HCA_USE_PKCE !== "false";
