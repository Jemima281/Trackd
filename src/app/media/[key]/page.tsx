import { Suspense } from "react";
import Discussion from "@/components/Discussion";

export default function MediaPage({ params }: PageProps<"/media/[key]">) {
  // The media key is only known at request time, so it's read inside Suspense.
  return (
    <Suspense fallback={<p className="py-24 text-center text-white/50">Loading discussion…</p>}>
      <Discussion params={params} />
    </Suspense>
  );
}
