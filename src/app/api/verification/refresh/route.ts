import { ApiError, json, limit, requireSession, route } from "@/lib/api";
import { HcaError } from "@/lib/hca";
import { logActivity } from "@/lib/members";
import { syncVerification } from "@/lib/verification";

export const POST = route(async (req) => {
  const s = await requireSession();
  await limit(req, "verification-refresh", 300, 6, s.profileId);
  try {
    const result = await syncVerification(s.profileId, s.sessionId);
    if (!result.ok) {
      const msg = result.reason === "session_expired" ? "Your Hack Club session expired. Sign in again to refresh." : "Hack Club did not return a verification status. Sign in again and approve the verification scope.";
      throw new ApiError(401, msg, result.reason);
    }
    await logActivity(s.profileId, "verification_refreshed", result.status);
    return json({ ok: true, provider_status: result.status });
  } catch (e) {
    if (e instanceof HcaError) throw new ApiError(e.status === 401 ? 401 : 502, "Hack Club Auth could not be reached. Try again soon.", "provider_error");
    throw e;
  }
});
