import { json, limit, parseBody, requireSession, route, ApiError } from "@/lib/api";
import { updateProfile } from "@/lib/members";
import { profilePatchSchema } from "@/lib/schemas";

export const PATCH = route(async (req) => {
  const s = await requireSession();
  await limit(req, "profile-update", 60, 30, s.profileId);
  const patch = await parseBody(req, profilePatchSchema);
  const result = await updateProfile(s.profileId, patch);
  if (!result.ok) throw new ApiError(409, result.error, "username_taken");
  return json({ ok: true });
});
