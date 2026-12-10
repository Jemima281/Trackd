// Personal invite links: opening one (and signing up) makes you friends with
// whoever shared it. See supabase/migrations/0015_invites.sql.

import { createClient } from "@/lib/supabase/client";

const PENDING = "shuin-invite";

export const inviteUrl = (code: string) => `${location.origin}/invite/${code}`;

export async function myInvite() {
  const { data, error } = await createClient().rpc("my_invite");
  if (error) throw error;
  const row = (data as { code: string; invited: number }[])[0];
  return { code: row.code, invited: Number(row.invited) };
}

export async function resetInvite() {
  const { data, error } = await createClient().rpc("reset_invite");
  if (error) throw error;
  return data as string;
}

export async function previewInvite(code: string) {
  const { data, error } = await createClient().rpc("preview_invite", { link_code: code });
  if (error) throw error;
  return ((data ?? []) as { username: string; display_name: string | null; avatar_url: string | null }[])[0] ?? null;
}

export async function acceptInvite(code: string) {
  const { data, error } = await createClient().rpc("accept_invite", { link_code: code });
  if (error) throw error;
  return data as string;
}

// Opened logged out: remember the link so it's used once they're in.
export function savePendingInvite(code: string) {
  try {
    localStorage.setItem(PENDING, code);
  } catch {}
}
export function takePendingInvite() {
  try {
    const code = localStorage.getItem(PENDING);
    localStorage.removeItem(PENDING);
    return code;
  } catch {
    return null;
  }
}
