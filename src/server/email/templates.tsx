import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { ReactNode } from "react";

export type EmailLocale = "fr" | "en";

const COPY = {
  fr: {
    open: "Ouvrir dans Carreraa",
    footer: "Vous recevez cet e-mail car vous avez un compte Carreraa.",
    prefs: "Gérer mes notifications",
    tagline: "Apprendre. Prouver. Travailler. Évoluer.",
    digestIntro: (n: number) =>
      n === 1
        ? "1 nouvelle offre correspond à votre alerte :"
        : `${n} nouvelles offres correspondent à votre alerte :`,
    digestCta: "Voir toutes les offres",
    interviewIcs: "Le fichier calendrier (.ics) est joint à cet e-mail.",
    receiptItem: "Article",
    receiptTotal: "Total payé",
    receiptAttached: "Votre reçu est joint à ce message en PDF.",
    receiptThanks: "Merci pour votre paiement.",
  },
  en: {
    open: "Open in Carreraa",
    footer: "You are receiving this email because you have a Carreraa account.",
    prefs: "Manage my notifications",
    tagline: "Learn. Prove. Work. Grow.",
    digestIntro: (n: number) =>
      n === 1
        ? "1 new job matches your alert:"
        : `${n} new jobs match your alert:`,
    digestCta: "See all jobs",
    interviewIcs: "The calendar file (.ics) is attached to this email.",
    receiptItem: "Item",
    receiptTotal: "Total paid",
    receiptAttached: "Your receipt is attached to this message as a PDF.",
    receiptThanks: "Thank you for your payment.",
  },
} as const;

export function emailCopy(locale: EmailLocale) {
  return COPY[locale];
}

const font = "Inter, Arial, Helvetica, sans-serif";

function Shell({
  locale,
  preview,
  prefsUrl,
  children,
}: {
  locale: EmailLocale;
  preview: string;
  prefsUrl: string;
  children: ReactNode;
}) {
  const c = COPY[locale];
  return (
    <Html lang={locale}>
      <Head />
      <Preview>{preview}</Preview>
      <Body
        style={{
          backgroundColor: "#f4f6f8",
          margin: 0,
          padding: "24px 0",
          fontFamily: font,
        }}
      >
        <Container
          style={{
            maxWidth: 560,
            margin: "0 auto",
            backgroundColor: "#ffffff",
            borderRadius: 12,
            padding: "28px 28px 20px",
          }}
        >
          <Text
            style={{
              margin: 0,
              fontSize: 20,
              fontWeight: 700,
              color: "#0b3a5b",
            }}
          >
            Carreraa
          </Text>
          <Text
            style={{ margin: "2px 0 18px", fontSize: 12, color: "#64748b" }}
          >
            {c.tagline}
          </Text>
          {children}
          <Hr style={{ borderColor: "#e2e8f0", margin: "24px 0 12px" }} />
          <Text style={{ margin: 0, fontSize: 12, color: "#64748b" }}>
            {c.footer}{" "}
            <Link href={prefsUrl} style={{ color: "#0b6e8a" }}>
              {c.prefs}
            </Link>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

function Cta({ href, label }: { href: string; label: string }) {
  return (
    <Section style={{ margin: "20px 0 4px" }}>
      <Button
        href={href}
        style={{
          backgroundColor: "#0b3a5b",
          color: "#ffffff",
          borderRadius: 8,
          padding: "12px 20px",
          fontSize: 15,
          fontWeight: 600,
          textDecoration: "none",
        }}
      >
        {label}
      </Button>
    </Section>
  );
}

/** One template for every notification kind: the title and body are stored in both languages. */
export function NotificationEmail(p: {
  locale: EmailLocale;
  title: string;
  body: string;
  url: string;
  prefsUrl: string;
  extra?: string;
}) {
  const c = COPY[p.locale];
  return (
    <Shell locale={p.locale} preview={p.title} prefsUrl={p.prefsUrl}>
      <Heading
        as="h1"
        style={{ fontSize: 20, margin: "0 0 8px", color: "#0f172a" }}
      >
        {p.title}
      </Heading>
      {p.body ? (
        <Text
          style={{
            fontSize: 15,
            lineHeight: "22px",
            color: "#334155",
            margin: "0 0 8px",
          }}
        >
          {p.body}
        </Text>
      ) : null}
      {p.extra ? (
        <Text style={{ fontSize: 13, color: "#64748b" }}>{p.extra}</Text>
      ) : null}
      <Cta href={p.url} label={c.open} />
    </Shell>
  );
}

export type DigestJob = {
  title: string;
  org: string;
  city: string | null;
  url: string;
};

export function DigestEmail(p: {
  locale: EmailLocale;
  title: string;
  jobs: DigestJob[];
  moreUrl: string;
  prefsUrl: string;
}) {
  const c = COPY[p.locale];
  return (
    <Shell locale={p.locale} preview={p.title} prefsUrl={p.prefsUrl}>
      <Heading
        as="h1"
        style={{ fontSize: 20, margin: "0 0 8px", color: "#0f172a" }}
      >
        {p.title}
      </Heading>
      <Text style={{ fontSize: 15, color: "#334155" }}>
        {c.digestIntro(p.jobs.length)}
      </Text>
      {p.jobs.map((j) => (
        <Section
          key={j.url}
          style={{ borderTop: "1px solid #e2e8f0", padding: "10px 0" }}
        >
          <Link
            href={j.url}
            style={{ fontSize: 16, fontWeight: 600, color: "#0b3a5b" }}
          >
            {j.title}
          </Link>
          <Text style={{ margin: "2px 0 0", fontSize: 13, color: "#64748b" }}>
            {[j.org, j.city].filter(Boolean).join(" · ")}
          </Text>
        </Section>
      ))}
      <Cta href={p.moreUrl} label={c.digestCta} />
    </Shell>
  );
}

export function ReceiptEmail(p: {
  locale: EmailLocale;
  receiptNo: string;
  item: string;
  amount: string;
  prefsUrl: string;
}) {
  const c = COPY[p.locale];
  return (
    <Shell
      locale={p.locale}
      preview={`${p.receiptNo} · ${p.amount}`}
      prefsUrl={p.prefsUrl}
    >
      <Heading
        as="h1"
        style={{ fontSize: 20, margin: "0 0 8px", color: "#0f172a" }}
      >
        {p.receiptNo}
      </Heading>
      <Text style={{ fontSize: 15, color: "#334155" }}>{c.receiptThanks}</Text>
      <Text style={{ fontSize: 15, color: "#0f172a", margin: "0 0 4px" }}>
        <strong>{c.receiptItem}:</strong> {p.item}
        <br />
        <strong>{c.receiptTotal}:</strong> {p.amount}
      </Text>
      <Text style={{ fontSize: 13, color: "#64748b" }}>
        {c.receiptAttached}
      </Text>
    </Shell>
  );
}

/** Answer from the support team, with the original question quoted. */
export function SupportReplyEmail(p: {
  locale: EmailLocale;
  name: string;
  question: string;
  reply: string;
  helpUrl: string;
}) {
  const fr = p.locale === "fr";
  const c = COPY[p.locale];
  const text = {
    fontSize: 15,
    lineHeight: "22px",
    color: "#334155",
    whiteSpace: "pre-line" as const,
  };
  return (
    <Html lang={p.locale}>
      <Head />
      <Preview>{p.reply.slice(0, 120)}</Preview>
      <Body style={{ backgroundColor: "#f8fafc", fontFamily: "sans-serif" }}>
        <Container style={{ padding: 24, maxWidth: 560 }}>
          <Heading as="h1" style={{ fontSize: 20, color: "#0f172a" }}>
            {fr ? `Bonjour ${p.name},` : `Hello ${p.name},`}
          </Heading>
          <Text style={text}>{p.reply}</Text>
          <Text style={{ fontSize: 13, color: "#64748b", marginTop: 24 }}>
            {fr ? "Votre message :" : "Your message:"}
          </Text>
          <Text style={{ ...text, fontSize: 13, color: "#64748b" }}>
            {p.question}
          </Text>
          <Cta href={p.helpUrl} label={c.open} />
        </Container>
      </Body>
    </Html>
  );
}
