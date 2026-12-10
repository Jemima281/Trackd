import { Suspense } from "react";
import InviteLanding from "@/components/InviteLanding";

export default function InvitePage({ params }: PageProps<"/invite/[code]">) {
  return (
    <Suspense fallback={<p className="py-24 text-center text-white/50">Loading invite…</p>}>
      <InviteLanding params={params} />
    </Suspense>
  );
}
