import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";
import { attendanceStats, extractToken } from "@/lib/events";
import { parseMinEvents } from "@/lib/badges";
import { checkInSchema, eventCreateSchema, eventPatchSchema, manualCheckInSchema, organizerSchema } from "@/lib/schemas";

const TOKEN = "A".repeat(32);

describe("check-in code parsing", () => {
  it("accepts our URL form and a bare token", () => {
    expect(extractToken(`https://hack-id.vercel.app/checkin#${TOKEN}`)).toBe(TOKEN);
    expect(extractToken(`  ${TOKEN}  `)).toBe(TOKEN);
  });
  it("rejects anything else", () => {
    for (const bad of ["", "hello", "https://example.com/", "https://example.com/#short", `https://x.test/#${TOKEN}!`, "x".repeat(80)]) expect(extractToken(bad)).toBeNull();
  });
});

describe("csv export safety", () => {
  it("neutralises spreadsheet formulas and quotes special characters", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    for (const f of ["+1", "-1", "@SUM(A1)"]) expect(csvCell(f).startsWith("'")).toBe(true);
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell(null)).toBe("");
    expect(toCsv([["a", "b"], [1, "x\ny"]])).toBe('a,b\r\n1,"x\ny"\r\n');
  });
});

describe("attendance stats", () => {
  it("counts methods and time range", () => {
    const s = attendanceStats([
      { method: "qr", checked_in_at: "2026-01-01T10:05:00Z" },
      { method: "manual", checked_in_at: "2026-01-01T10:00:00Z" },
      { method: "qr", checked_in_at: "2026-01-01T10:30:00Z" }
    ]);
    expect(s).toMatchObject({ total: 3, qr: 2, manual: 1, first_at: "2026-01-01T10:00:00Z", last_at: "2026-01-01T10:30:00Z" });
    expect(attendanceStats([])).toMatchObject({ total: 0, first_at: null });
  });
});

describe("event schemas", () => {
  const ok = { title: "Hack Night", starts_at: "2026-12-10T18:00:00.000Z" };
  it("validates creation", () => {
    expect(eventCreateSchema.safeParse(ok).success).toBe(true);
    expect(eventCreateSchema.safeParse({ ...ok, ends_at: "2026-12-10T17:00:00.000Z" }).success).toBe(false);
    expect(eventCreateSchema.safeParse({ ...ok, title: "" }).success).toBe(false);
    expect(eventCreateSchema.safeParse({ ...ok, created_by: "someone" }).success).toBe(false);
    expect(eventCreateSchema.safeParse({ ...ok, starts_at: "tomorrow" }).success).toBe(false);
  });
  it("only lets patches change known fields", () => {
    expect(eventPatchSchema.safeParse({ status: "open" }).success).toBe(true);
    expect(eventPatchSchema.safeParse({ status: "archived" }).success).toBe(false);
    expect(eventPatchSchema.safeParse({}).success).toBe(false);
    expect(eventPatchSchema.safeParse({ created_by: "x" }).success).toBe(false);
  });
  it("is strict on check-in and organizer bodies", () => {
    expect(checkInSchema.safeParse({ code: TOKEN }).success).toBe(true);
    expect(checkInSchema.safeParse({ code: TOKEN, event_id: "x" }).success).toBe(false);
    expect(manualCheckInSchema.safeParse({ profile_id: "123e4567-e89b-42d3-a456-426614174000" }).success).toBe(true);
    expect(manualCheckInSchema.safeParse({ profile_id: "nope" }).success).toBe(false);
    expect(organizerSchema.safeParse({ organizer: true }).success).toBe(true);
  });
  it("parses the event badge rule config", () => {
    expect(parseMinEvents({ min_events: 1 })).toBe(1);
    for (const bad of [{}, { min_events: 0 }, { min_events: "1" }, { min_events: 1000 }]) expect(parseMinEvents(bad)).toBeNull();
  });
});
