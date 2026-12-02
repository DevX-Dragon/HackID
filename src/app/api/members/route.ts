import { json, limit, route } from "@/lib/api";
import { listPublicMembers } from "@/lib/members";
import { membersQuerySchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  await limit(req, "members-list", 60, 90);
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const query = membersQuerySchema.parse(params);
  return json(await listPublicMembers(query));
});
