export interface ProfileData {
  email?: string;
  first_name?: string | null;
  last_name?: string | null;
  alias?: string | null;
  avatar_id?: string | null;
  avatar_color?: number;
  avatar_photo?: string | null;
  avatar_url?: string | null;
  onboarded?: boolean;
  currency?: string;
  theme?: 'light' | 'dark' | 'system';
}
