import type { ProviderStatus } from "@/lib/hca";

export type VerificationDisplay = "verified" | "pending" | "not_verified" | "revoked";
export type CardTemplate = "classic" | "developer" | "minimal" | "creative";
export type CardTheme = "light" | "dark";
export type CardLayout = "horizontal" | "vertical";

export interface CardVisibility {
  country: boolean;
  member_since: boolean;
  username: boolean;
}

export interface CardSettings {
  template: CardTemplate;
  theme: CardTheme;
  accent_color: string;
  layout: CardLayout;
  visibility_settings: CardVisibility;
}

export interface CardData {
  displayName: string;
  username: string;
  hackid: string;
  country: string | null;
  memberSince: string;
  avatarUrl: string | null;
  verification: VerificationDisplay;
  qrDataUrl: string;
  settings: CardSettings;
}

export interface SessionUser {
  profileId: string;
  isAdmin: boolean;
  adminRole: "moderator" | "admin" | null;
}

export interface PublicProfileSettings {
  is_public: boolean;
  show_slack: boolean;
  show_country: boolean;
  show_bio: boolean;
  show_skills: boolean;
  show_interests: boolean;
  show_projects: boolean;
  show_avatar: boolean;
  show_in_directory: boolean;
  show_badges: boolean;
}

export type { ProviderStatus };
