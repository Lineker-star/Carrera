import { cn } from "@/lib/utils";

type LogoProps = {
  className?: string;
  /** Show the wordmark next to the mark. */
  withWordmark?: boolean;
  size?: number;
};

/** Carreraa mark: an open "C" ring (gold → teal) with an upward step. */
export function LogoMark({
  size = 32,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="carrera-mark" x1="8" y1="40" x2="42" y2="8">
          <stop offset="0" stopColor="#F4C430" />
          <stop offset="1" stopColor="#00BFA6" />
        </linearGradient>
      </defs>
      <path
        d="M38 14.5A15.5 15.5 0 1 0 38 33.5"
        stroke="url(#carrera-mark)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M26 31l6-7 4 4 7-9"
        stroke="url(#carrera-mark)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ className, withWordmark = true, size = 32 }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark size={size} />
      {withWordmark ? (
        <span className="font-heading text-xl font-extrabold tracking-tight text-foreground">
          Carreraa
        </span>
      ) : (
        <span className="sr-only">Carreraa</span>
      )}
    </span>
  );
}
