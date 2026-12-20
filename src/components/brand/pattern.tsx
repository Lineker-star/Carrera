import { cn } from "@/lib/utils";

/** Decorative lattice background. Hero sections and empty states only. */
export function Pattern({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 bg-pattern opacity-[0.05]",
        className,
      )}
    />
  );
}
