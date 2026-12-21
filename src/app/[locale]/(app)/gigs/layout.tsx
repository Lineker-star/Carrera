import type { ReactNode } from "react";
import { GigsNav } from "@/features/gigs/gigs-nav";

export default function GigsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-6xl space-y-6">
      <GigsNav />
      {children}
    </div>
  );
}
