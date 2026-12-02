import type { VerificationDisplay } from "@/types";

export type ProviderStatusKey = "needs_submission" | "pending" | "verified" | "ineligible";

export const providerLabels: Record<ProviderStatusKey, string> = {
  needs_submission: "Verification not submitted",
  pending: "Verification pending",
  verified: "Verified",
  ineligible: "Not eligible"
};

export const displayLabels: Record<VerificationDisplay, string> = {
  verified: "Verified",
  pending: "Pending",
  not_verified: "Not verified",
  revoked: "Revoked"
};
