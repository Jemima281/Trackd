"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Avatar from "@/components/Avatar";
import { describeError } from "@/components/LoadError";
import { CATEGORIES } from "@/lib/categories";
import { acceptInvite, previewInvite, savePendingInvite } from "@/lib/invites";

type Preview = Awaited<ReturnType<typeof previewInvite>>;

// Opened from someone's invite link: who sent it, then one tap to be friends.
export default function InviteLanding({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const router = useRouter();
  const { user, profile, loading } = useAuth();
  const [preview, setPreview] = useState<Preview | "loading">("loading");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    previewInvite(code)
      .then(setPreview)
      .catch((err) => setError(describeError(err)));
  }, [code]);

  // Logged out: keep the link so signing up (or in) adds the friend.
  useEffect(() => {
    if (!loading && !user && preview && preview !== "loading") savePendingInvite(code);
  }, [loading, user, preview, code]);

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      const username = await acceptInvite(code);
      router.push(`/u/${username}`);
    } catch (err) {
      setError(describeError(err));
      setBusy(false);
    }
  }

  if (preview === "loading" && !error) return <p className="py-24 text-center text-white/50">Loading invite…</p>;
  if (!preview || preview === "loading") {
    return (
      <div className="flex flex-col items-center gap-3 py-24 text-center">
        <h1 className="text-2xl font-black">This invite link doesn&apos;t work</h1>
        <p className="text-white/50">{error ?? "It may have been replaced with a new one."}</p>
        <Link href="/" className="mt-2 rounded-full bg-amber-400 px-6 py-2.5 font-bold text-black">
          Go to Shuin
        </Link>
      </div>
    );
  }

  const name = preview.display_name || `@${preview.username}`;
  const own = profile?.username === preview.username;

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-5 py-16 text-center">
      <div className="relative animate-rise">
        <div className="absolute -inset-6 rounded-full bg-amber-400/20 blur-2xl" />
        <div className="relative">
          <Avatar username={preview.username} url={preview.avatar_url} size="lg" />
        </div>
      </div>
      <div className="flex animate-rise flex-col gap-1" style={{ animationDelay: "80ms" }}>
        <p className="text-sm text-white/50">You&apos;ve been invited by</p>
        <h1 className="text-3xl font-black leading-tight">{name}</h1>
        {preview.display_name && <p className="text-sm text-white/40">@{preview.username}</p>}
      </div>
      <p className="animate-rise text-white/70" style={{ animationDelay: "160ms" }}>
        Track what you watch, read and play. Earn XP, climb from Bronze to Legend, and see who&apos;s ahead.
      </p>
      <div className="flex animate-rise flex-wrap justify-center gap-2" style={{ animationDelay: "220ms" }}>
        {CATEGORIES.map((c) => (
          <span key={c.type} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-white/70">
            {c.icon} {c.label}
          </span>
        ))}
      </div>

      {error && <p className="text-sm text-red-300">{error}</p>}

      <div className="flex w-full animate-rise flex-col gap-2" style={{ animationDelay: "280ms" }}>
        {loading ? null : own ? (
          <p className="rounded-2xl bg-white/5 px-4 py-3 text-sm text-white/60">
            This is your own link. Send it to friends and they&apos;ll be added automatically.
          </p>
        ) : user ? (
          <button
            onClick={accept}
            disabled={busy}
            className="rounded-full bg-amber-400 py-3 font-bold text-black hover:bg-amber-300 disabled:opacity-50"
          >
            {busy ? "Adding…" : `Add ${name} as a friend`}
          </button>
        ) : (
          <>
            <Link href="/signup" className="rounded-full bg-amber-400 py-3 font-bold text-black hover:bg-amber-300">
              Join Shuin
            </Link>
            <Link href="/login" className="rounded-full border border-white/15 py-3 font-semibold text-white/80">
              I have an account
            </Link>
            <p className="text-xs text-white/40">You&apos;ll be friends with {name} as soon as you&apos;re in.</p>
          </>
        )}
      </div>
    </div>
  );
}
