"use client";

import { useEffect, useState } from "react";
import { inviteUrl, myInvite, resetInvite } from "@/lib/invites";

// "Invite friends": your personal link. Anyone who joins through it is added
// as your friend automatically.
export default function InviteCard() {
  const [invite, setInvite] = useState<{ code: string; invited: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    myInvite()
      .then(setInvite)
      .catch(() => setFailed(true));
  }, []);

  if (failed) return null; // e.g. the 0015 migration hasn't been run yet
  const url = invite ? inviteUrl(invite.code) : null;
  const shown = url?.replace(/^https?:\/\//, "");

  async function share() {
    if (!url) return;
    const text = "Track what you watch, read and play with me on Shuin";
    if (navigator.share) {
      try {
        await navigator.share({ title: "Join me on Shuin", text, url });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    copy();
  }

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      prompt("Copy your invite link:", url);
    }
  }

  async function reset() {
    if (!confirm("Make a new link? Your old link will stop working.")) return;
    try {
      const code = await resetInvite();
      setInvite((prev) => (prev ? { ...prev, code } : prev));
    } catch {
      alert("Couldn't make a new link. Try again in a moment.");
    }
  }

  return (
    <section className="relative overflow-hidden rounded-3xl border border-amber-400/25 bg-gradient-to-br from-amber-400/[0.12] via-orange-500/[0.06] to-transparent p-5">
      <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-amber-400/20 blur-3xl" />
      <div className="relative flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-black">Invite friends</h2>
            <p className="text-sm text-white/60">Anyone who joins with your link is added as your friend.</p>
          </div>
          {invite && invite.invited > 0 && (
            <div className="shrink-0 text-right">
              <p className="text-2xl font-black leading-none text-amber-400">{invite.invited}</p>
              <p className="text-[11px] text-white/50">joined</p>
            </div>
          )}
        </div>

        <button
          onClick={copy}
          disabled={!invite}
          className="flex items-center gap-2 rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-left"
        >
          <span className="min-w-0 flex-1 truncate font-mono text-sm text-white/80">
            {shown ?? <span className="skeleton inline-block h-4 w-40 rounded" />}
          </span>
          <span className={`shrink-0 text-xs font-bold ${copied ? "text-emerald-400" : "text-amber-400"}`}>
            {copied ? "Copied ✓" : "Copy"}
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={share}
            disabled={!invite}
            className="flex-1 rounded-full bg-amber-400 py-2.5 font-bold text-black hover:bg-amber-300 disabled:opacity-50"
          >
            Share invite link
          </button>
          <button onClick={reset} disabled={!invite} className="px-2 text-xs text-white/40 hover:text-white/70">
            New link
          </button>
        </div>
      </div>
    </section>
  );
}
