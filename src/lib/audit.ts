import { db } from "./db";

export interface AuditActor {
  profileId: string;
}

export async function audit(
  actor: AuditActor,
  action: string,
  targetType: string,
  targetId: string | null,
  detail: Record<string, unknown> = {}
) {
  const { data: who } = await db().from("profiles").select("username").eq("id", actor.profileId).maybeSingle();
  const { error } = await db().from("audit_log").insert({
    actor_id: actor.profileId,
    actor_username: who?.username ?? null,
    action,
    target_type: targetType,
    target_id: targetId,
    detail
  });
  if (error) throw new Error(`audit_log: ${error.message}`);
}
