import type { AbstractIntlMessages } from "next-intl";

type Msgs = Record<string, unknown>;

/** Namespaces needed by client components that appear on every page (header, footer, banners, errors). */
export function baseClientMessages(all: Msgs): AbstractIntlMessages {
  return {
    nav: all.nav,
    shell: all.shell,
    brand: all.brand,
    app: all.app,
    errors: all.errors,
    errorPage: all.errorPage,
    consent: all.consent,
  } as AbstractIntlMessages;
}

/** Everything the signed-in app, org, admin and auth areas need on the client. */
export function fullClientMessages(all: Msgs): AbstractIntlMessages {
  return {
    nav: all.nav,
    shell: all.shell,
    brand: all.brand,
    app: all.app,
    auth: all.auth,
    settings: all.settings,
    errors: all.errors,
    onboarding: all.onboarding,
    org: all.org,
    // the KPI dashboard and audit viewer are server-rendered
    admin: Object.fromEntries(
      Object.entries(all.admin as Record<string, unknown>).filter(
        ([k]) => !["dashboard", "audit"].includes(k),
      ),
    ),
    // catalog/card/learn strings are only used by server components
    academy: Object.fromEntries(
      Object.entries(all.academy as Record<string, unknown>).filter(
        ([k]) => !["card", "catalog", "learn"].includes(k),
      ),
    ),
    notifications: all.notifications,
    network: all.network,
    gigs: all.gigs,
    hub: all.hub,
    partners: all.partners,
    messages: all.messages,
    errorPage: all.errorPage,
    consent: all.consent,
    // admin dashboard strings are server-rendered
    assistant: Object.fromEntries(
      Object.entries(all.assistant as Record<string, unknown>).filter(
        ([k]) => k !== "admin",
      ),
    ),
    // only the checkout, order status, payout and finance forms run on the client
    payments: Object.fromEntries(
      Object.entries(all.payments as Record<string, unknown>).filter(
        ([k]) => !["orders", "plus", "billing", "featured"].includes(k),
      ),
    ),
    // job search/detail/org pages are server-rendered
    jobs: Object.fromEntries(
      Object.entries(all.jobs as Record<string, unknown>).filter(
        ([k]) => !["search", "detail", "org"].includes(k),
      ),
    ),
    // public/verify pages are server-rendered, so their strings stay out of the client bundle
    passport: Object.fromEntries(
      Object.entries(all.passport as Record<string, unknown>).filter(
        ([k]) => k !== "public" && k !== "verify",
      ),
    ),
  } as AbstractIntlMessages;
}

function pickPath(all: Msgs, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>((o, k) => (o as Msgs | undefined)?.[k], all);
}

/** Base messages plus the listed (optionally dotted) namespaces, for public pages with a few client widgets. */
export function scopedClientMessages(
  all: Msgs,
  namespaces: readonly string[],
): AbstractIntlMessages {
  const out: Msgs = { ...(baseClientMessages(all) as Msgs) };
  for (const ns of namespaces) {
    const value = pickPath(all, ns);
    if (value === undefined) continue;
    const keys = ns.split(".");
    let cur = out;
    keys.slice(0, -1).forEach((k) => {
      cur[k] = { ...((cur[k] as Msgs | undefined) ?? {}) };
      cur = cur[k] as Msgs;
    });
    cur[keys[keys.length - 1]!] = value;
  }
  return out as AbstractIntlMessages;
}
