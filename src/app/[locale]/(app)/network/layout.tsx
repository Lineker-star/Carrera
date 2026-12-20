import type { ReactNode } from "react";
import { NetworkNav } from "@/features/network/network-nav";

export default function NetworkLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <NetworkNav />
      {children}
    </div>
  );
}
