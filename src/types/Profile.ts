export interface ProfileData {
  email?: string;
  first_name?: string | null;
  last_name?: string | null;
  avatar_url?: string | null;
  currency?: string;
  theme?: 'light' | 'dark' | 'system';
}
