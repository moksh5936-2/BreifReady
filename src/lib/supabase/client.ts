import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let browserClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }
  if (!browserClient) {
    browserClient = createClient(supabaseUrl, supabaseAnonKey);
  }
  return browserClient;
}

export const supabase = getSupabaseClient();

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

/* ------------------------------------------------------------------ */
/* Auth helpers (browser client)                                      */
/* ------------------------------------------------------------------ */

export interface AuthResult {
  error: string | null;
}

export async function signUp(email: string, password: string): Promise<AuthResult> {
  const client = getSupabaseClient();
  if (!client) return { error: "Supabase is not configured" };
  const { error } = await client.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${window.location.origin}/auth/callback`,
    },
  });
  return { error: error?.message ?? null };
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const client = getSupabaseClient();
  if (!client) return { error: "Supabase is not configured" };
  const { error } = await client.auth.signInWithPassword({ email, password });
  return { error: error?.message ?? null };
}

export async function signOut(): Promise<AuthResult> {
  const client = getSupabaseClient();
  if (!client) return { error: "Supabase is not configured" };
  const { error } = await client.auth.signOut();
  return { error: error?.message ?? null };
}

export async function resetPassword(email: string): Promise<AuthResult> {
  const client = getSupabaseClient();
  if (!client) return { error: "Supabase is not configured" };
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/auth/reset-password`,
  });
  return { error: error?.message ?? null };
}

export async function updatePassword(password: string): Promise<AuthResult> {
  const client = getSupabaseClient();
  if (!client) return { error: "Supabase is not configured" };
  const { error } = await client.auth.updateUser({ password });
  return { error: error?.message ?? null };
}

export async function getCurrentUser() {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ?? null;
}
