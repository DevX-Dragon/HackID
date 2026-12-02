import { ApiError, json, limit, route } from "@/lib/api";
import { getPublicProfile } from "@/lib/members";
import { usernameSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export const GET = route(async (req, ctx: { params: { username: string } }) => {
  await limit(req, "member-profile", 60, 90);
  const username = usernameSchema.safeParse(ctx.params.username);
  if (!username.success) throw new ApiError(404, "Member not found");
  const profile = await getPublicProfile(username.data);
  if (!profile) throw new ApiError(404, "Member not found");
  const { profileId, card, ...rest } = profile;
  return json({ ...rest, card });
});
