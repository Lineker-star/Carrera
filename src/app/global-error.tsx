"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/sentry-browser";

/** Renders when the root layout itself fails, so it cannot rely on providers or translations. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error);
  }, [error]);
  return (
    <html lang="fr">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          padding: "4rem 1rem",
          textAlign: "center",
        }}
      >
        <h1>Une erreur est survenue · Something went wrong</h1>
        <p>Veuillez réessayer. · Please try again.</p>
        <button
          type="button"
          onClick={reset}
          style={{ minHeight: 44, padding: "0 1rem", fontSize: "1rem" }}
        >
          Réessayer · Retry
        </button>
      </body>
    </html>
  );
}
