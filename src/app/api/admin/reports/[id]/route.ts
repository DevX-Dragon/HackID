import { z } from "zod";
import { ApiError, json, parseBody, requireAdmin, route } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";

const schema = z.object({ status: z.enum(["open", "reviewing", "resolved", "dismissed"]) }).strict();

export const PATCH = route(async (req, ctx: { params: { id: string } }) => {
  const s = await requireAdmin();
  const id = z.string().uuid().safeParse(ctx.params.id);
  if (!id.success) throw new ApiError(400, "Invalid report id");
  const { status } = await parseBody(req, schema);
  await db().from("reports").update({ status }).eq("id", id.data);
  await audit(s, "report.status_changed", "report", id.data, { status });
  return json({ ok: true });
});
