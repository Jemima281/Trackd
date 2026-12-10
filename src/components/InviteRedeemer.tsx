"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { acceptInvite, takePendingInvite } from "@/lib/invites";

// Someone opened an invite link while logged out, then signed up or logged
// in: use the link now and say who they're friends with.
export default function InviteRedeemer() {
  const { user, profile } = useAuth();
  const [friend, setFriend] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !profile) return;
    const code = takePendingInvite();
    if (!code) return;
    acceptInvite(code)
      .then((name) => {
        setFriend(name);
        setTimeout(() => setFriend(null), 6000);
      })
      .catch(() => {}); // own link, or replaced: nothing to say
  }, [user, profile]);

  if (!friend) return null;
  return (
    <div className="fixed inset-x-0 top-[calc(4.5rem+env(safe-area-inset-top))] z-50 flex animate-rise justify-center px-4">
      <Link
        href={`/u/${friend}`}
        onClick={() => setFriend(null)}
        className="rounded-full border border-amber-300/40 bg-[#15151c] px-5 py-2.5 text-sm font-semibold shadow-2xl"
      >
        🤝 You and <span className="text-amber-400">@{friend}</span> are now friends
      </Link>
    </div>
  );
}
