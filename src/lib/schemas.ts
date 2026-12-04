import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9_-]{2,29}$/, "3–30 characters: letters, numbers, dashes and underscores");

const httpUrl = z
  .string()
  .trim()
  .max(200)
  .url()
  .refine((u) => /^https?:\/\//i.test(u), "Must start with http:// or https://");

const tag = z.string().trim().min(1).max(24);

export const profilePatchSchema = z
  .object({
    display_name: z.string().trim().min(1).max(60),
    username: usernameSchema,
    bio: z.string().trim().max(280).nullable(),
    country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).nullable(),
    skills: z.array(tag).max(12),
    interests: z.array(tag).max(12),
    social_links: z
      .object({
        github: z.string().trim().max(60).regex(/^[A-Za-z0-9-]*$/).optional(),
        website: httpUrl.optional().or(z.literal("")),
        twitter: z.string().trim().max(30).regex(/^[A-Za-z0-9_]*$/).optional(),
        mastodon: httpUrl.optional().or(z.literal(""))
      })
      .strict(),
    public: z
      .object({
        is_public: z.boolean(),
        show_slack: z.boolean(),
        show_country: z.boolean(),
        show_bio: z.boolean(),
        show_skills: z.boolean(),
        show_interests: z.boolean(),
        show_projects: z.boolean(),
        show_avatar: z.boolean(),
        // Optional so older clients that don't send it keep working.
        show_in_directory: z.boolean().optional(),
        show_badges: z.boolean().optional()
      })
      .strict()
  })
  .partial()
  .strict();

export type ProfilePatch = z.infer<typeof profilePatchSchema>;

export const cardPatchSchema = z
  .object({
    template: z.enum(["classic", "developer", "minimal", "creative"]),
    theme: z.enum(["light", "dark"]),
    accent_color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    layout: z.enum(["horizontal", "vertical"]),
    visibility_settings: z
      .object({ country: z.boolean(), member_since: z.boolean(), username: z.boolean() })
      .strict()
  })
  .partial()
  .strict();

export const projectSchema = z
  .object({
    title: z.string().trim().min(1).max(80),
    description: z.string().trim().max(400).nullable().optional(),
    url: httpUrl.nullable().optional()
  })
  .strict();

export const projectPatchSchema = projectSchema.partial().refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const issueBadgeSchema = z
  .object({ badge_id: z.string().uuid(), note: z.string().trim().max(200).nullable().optional() })
  .strict();

export const awardActionSchema = z
  .object({ action: z.enum(["revoke", "restore"]), reason: z.string().trim().max(200).nullable().optional() })
  .strict();

const isoDate = z.string().datetime({ offset: true });

export const eventCreateSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().max(1000).nullable().optional(),
    location: z.string().trim().max(120).nullable().optional(),
    starts_at: isoDate,
    ends_at: isoDate.nullable().optional(),
    require_verified: z.boolean().optional()
  })
  .strict()
  .refine((v) => !v.ends_at || new Date(v.ends_at) > new Date(v.starts_at), { message: "End must be after start", path: ["ends_at"] });

export const eventPatchSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().max(1000).nullable(),
    location: z.string().trim().max(120).nullable(),
    starts_at: isoDate,
    ends_at: isoDate.nullable(),
    status: z.enum(["draft", "open", "closed"]),
    require_verified: z.boolean()
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const checkInSchema = z.object({ code: z.string().trim().min(8).max(300) }).strict();
export const manualCheckInSchema = z.object({ profile_id: z.string().uuid() }).strict();
export const organizerSchema = z.object({ organizer: z.boolean() }).strict();

export const featuredSchema = z.object({ featured: z.boolean() }).strict();

export const reportSchema = z.object({ reason: z.string().trim().min(5).max(500) }).strict();

export const adminVerificationSchema = z.object({ action: z.enum(["revoke", "restore"]) }).strict();

export const membersQuerySchema = z.object({
  q: z.string().trim().max(60).optional(),
  country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).optional(),
  skill: z.string().trim().max(24).optional(),
  interest: z.string().trim().max(24).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1)
});
