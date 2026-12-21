import type { ReactNode } from "react";
import { HubNav } from "@/features/hub/hub-nav";

export default function HubLayout({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-6xl space-y-6">
      <HubNav />
      {children}
    </div>
  );
}
