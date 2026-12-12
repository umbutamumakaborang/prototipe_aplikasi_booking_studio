import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabasePublicKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  "";

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      !parsed.hostname.includes("your-project") &&
      !parsed.hostname.includes("placeholder")
    );
  } catch {
    return false;
  }
}

function isPlaceholderKey(value: string): boolean {
  if (!value) return true;
  const lower = value.toLowerCase();
  return (
    lower.includes("your-anon-key") ||
    lower.includes("your-supabase-anon-key") ||
    lower.includes("your-publishable-key") ||
    lower.includes("placeholder")
  );
}

export const isSupabaseConfigured =
  isValidHttpUrl(supabaseUrl) && !isPlaceholderKey(supabasePublicKey);

export const supabase = createClient(
  isValidHttpUrl(supabaseUrl)
    ? supabaseUrl
    : "https://placeholder.supabase.co",
  supabasePublicKey || "placeholder-anon-key"
);
