import { ApiError, json, limit, parseBody, requireSession, route } from "@/lib/api";
import { db } from "@/lib/db";
import { projectSchema } from "@/lib/schemas";

export const POST = route(async (req) => {
  const s = await requireSession();
  await limit(req, "project-create", 600, 20, s.profileId);
  const body = await parseBody(req, projectSchema);
  const { count } = await db().from("projects").select("id", { count: "exact", head: true }).eq("profile_id", s.profileId);
  if ((count ?? 0) >= 12) throw new ApiError(400, "You can list up to 12 projects");
  const { data, error } = await db()
    .from("projects")
    .insert({ profile_id: s.profileId, title: body.title, description: body.description ?? null, url: body.url ?? null })
    .select("id, title, description, url, created_at")
    .single();
  if (error) throw new Error(error.message);
  return json({ project: data }, 201);
});
