// @vitest-environment node
import { render } from "@react-email/render";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DigestEmail,
  NotificationEmail,
  ReceiptEmail,
} from "@/server/email/templates";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("email templates", () => {
  it("renders a notification in French and English with the preferences link", async () => {
    for (const locale of ["fr", "en"] as const) {
      const html = await render(
        <NotificationEmail
          locale={locale}
          title="Entretien programmé"
          body="Opérateur de soudure"
          url="https://carrera.test/fr/applications/1"
          prefsUrl="https://carrera.test/fr/settings/notifications"
        />,
      );
      expect(html).toContain(`lang="${locale}"`);
      expect(html).toContain("Entretien programmé");
      expect(html).toContain("https://carrera.test/fr/applications/1");
      expect(html).toContain("https://carrera.test/fr/settings/notifications");
      expect(html).toContain(
        locale === "fr" ? "Ouvrir dans Carreraa" : "Open in Carreraa",
      );
    }
  });

  it("renders a job digest with every job and a plain-text version", async () => {
    const el = (
      <DigestEmail
        locale="en"
        title="2 new jobs"
        moreUrl="https://carrera.test/en/jobs"
        prefsUrl="https://carrera.test/en/settings/notifications"
        jobs={[
          {
            title: "Welder",
            org: "Douala Steel",
            city: "Douala",
            url: "https://carrera.test/en/j/1",
          },
          {
            title: "Accountant",
            org: "Bank X",
            city: null,
            url: "https://carrera.test/en/j/2",
          },
        ]}
      />
    );
    const html = await render(el);
    const text = await render(el, { plainText: true });
    expect(html).toContain("Welder");
    expect(html).toContain("Accountant");
    expect(html).toContain("2 new jobs match your alert");
    expect(text).toContain("Welder");
    expect(text).not.toContain("<");
  });

  it("renders a receipt email", async () => {
    const html = await render(
      <ReceiptEmail
        locale="fr"
        receiptNo="CAR-2026-000001"
        item="Cours"
        amount="10 000 FCFA"
        prefsUrl="https://x.test"
      />,
    );
    expect(html).toContain("CAR-2026-000001");
    expect(html).toContain("Merci pour votre paiement");
  });
});

describe("sendEmail", () => {
  async function load(key?: string) {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    if (key) vi.stubEnv("RESEND_API_KEY", key);
    return import("@/server/email/send");
  }
  const react = (
    <NotificationEmail
      locale="en"
      title="Hi"
      body=""
      url="https://x.test"
      prefsUrl="https://x.test/p"
    />
  );

  it("does nothing without an API key", async () => {
    const { sendEmail, emailConfigured } = await load();
    expect(emailConfigured()).toBe(false);
    await expect(
      sendEmail({ to: "a@b.test", subject: "s", react, idempotencyKey: "k" }),
    ).resolves.toMatchObject({ ok: false, retryable: false });
  });

  it("posts to Resend with an idempotency key and attachments, and reports retryable failures", async () => {
    const { sendEmail } = await load("re_test_key");
    const calls: {
      headers: Record<string, string>;
      body: Record<string, unknown>;
    }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_u: string, init: RequestInit) => {
        calls.push({
          headers: init.headers as Record<string, string>,
          body: JSON.parse(String(init.body)),
        });
        return new Response("{}", { status: calls.length === 1 ? 200 : 503 });
      }),
    );
    const ok = await sendEmail({
      to: "a@b.test",
      subject: "Subject",
      react,
      attachments: [{ filename: "x.ics", content: Buffer.from("BEGIN") }],
      unsubscribeUrl: "https://x.test/p",
      idempotencyKey: "notification-1",
    });
    expect(ok).toEqual({ ok: true });
    expect(calls[0]!.headers["Idempotency-Key"]).toBe("notification-1");
    expect(calls[0]!.headers.Authorization).toBe("Bearer re_test_key");
    expect(calls[0]!.body).toMatchObject({
      to: ["a@b.test"],
      subject: "Subject",
    });
    expect(
      (calls[0]!.body.attachments as { content: string }[])[0]!.content,
    ).toBe(Buffer.from("BEGIN").toString("base64"));
    expect(
      (calls[0]!.body.headers as Record<string, string>)["List-Unsubscribe"],
    ).toBe("<https://x.test/p>");
    const retry = await sendEmail({
      to: "a@b.test",
      subject: "s",
      react,
      idempotencyKey: "k2",
    });
    expect(retry).toMatchObject({ ok: false, retryable: true });
  });
});
