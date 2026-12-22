// Seeds clearly-labelled DEMO data (users, orgs, academy, jobs, network, gigs, hub, messaging) for testing.
//
// Usage (run from a trusted machine; uses the service-role key):
//   pnpm seed:demo --yes                       -> node --env-file=.env.local scripts/seed-demo.mjs --yes
//   node --env-file=.env.production.local scripts/seed-demo.mjs --yes     (any env file works)
//
// Required env : NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (and the `--yes` flag).
// Optional env : DEMO_PASSWORD (>= 8 chars). If set, demo users get that password so you can sign in as
//                them (e.g. demo+aminatou@carrera-demo.invalid). Otherwise they have no password.
//
// Traceability: demo auth users all end with @carrera-demo.invalid; every other row uses a deterministic
// uuidv5 id (scripts/lib/demo-common.mjs) and/or a slug prefixed "demo-". Re-running is safe (upserts).
// Remove everything with `pnpm unseed:demo` (same env/flags).
//
// NOT seeded on purpose: funding_opportunities, investor_profiles, orders/payments/ledger/payouts,
// credentials, platform admin roles, documents/uploads.
import {
  uid,
  DEMO_DOMAIN,
  requireEnvAndConsent,
  listDemoUsers,
} from "./lib/demo-common.mjs";
import { COURSES } from "./lib/demo-courses.mjs";
import { TWINS } from "./lib/demo-courses-twins.mjs";

const admin = requireEnvAndConsent("seed-demo");
const counts = {};
const day = 86400000;
const ago = (d, h = 0) =>
  new Date(Date.now() - d * day - h * 3600000).toISOString();
const ahead = (d, h = 0) =>
  new Date(Date.now() + d * day + h * 3600000).toISOString();
const dateOnly = (iso) => iso.slice(0, 10);

async function up(table, rows, onConflict = "id") {
  if (!rows.length) return;
  const { error } = await admin.from(table).upsert(rows, { onConflict });
  if (error) throw new Error(`${table}: ${error.message}`);
  counts[table] = (counts[table] ?? 0) + rows.length;
}

// ------------------------------------------------------------------ users
const U = {
  aminatou: {
    name: "Aminatou Njoya",
    handle: "demo-aminatou",
    locale: "fr",
    city: "Douala",
    region: "Littoral",
    personas: ["learner", "job_seeker"],
    goals: ["find_job", "learn_skills", "find_mentor"],
    open: true,
    headline: "Assistante marketing digital · diplômée en communication",
    bio: "Diplômée en communication, je gère les réseaux sociaux de petites boutiques à Douala et je cherche un poste d'assistante marketing.",
    skills: [
      ["digital-marketing", 3],
      ["social-media-management", 4],
      ["communication", 4],
      ["canva", 3],
    ],
    exp: {
      title: "Community manager (freelance)",
      company: "Boutiques Akwa",
      location: "Douala",
      start: "2023-02-01",
      end: null,
      description:
        "Gestion des pages Facebook et WhatsApp Business de trois boutiques de mode.",
    },
    edu: {
      institution: "Université de Douala",
      degree: "Licence en communication",
      field: "Communication des organisations",
      start: 2019,
      end: 2022,
    },
    portfolio: {
      title: "Campagne Facebook pour une boutique de mode",
      description:
        "Calendrier éditorial de 4 semaines et visuels Canva pour une boutique d'Akwa.",
      url: "https://example.com/portfolio/campagne-mode",
    },
  },
  brice: {
    name: "Brice Tchoumi",
    handle: "demo-brice",
    locale: "fr",
    city: "Yaoundé",
    region: "Centre",
    personas: ["learner", "job_seeker", "entrepreneur"],
    goals: ["learn_skills", "start_business", "find_job"],
    open: true,
    headline: "Développeur web junior · fondateur de TutoMboa",
    bio: "Étudiant en informatique à Yaoundé, je développe des sites web et je construis une plateforme de tutorat scolaire.",
    skills: [
      ["html-and-css", 4],
      ["javascript", 3],
      ["react", 3],
      ["git-and-version-control", 3],
    ],
    exp: {
      title: "Stagiaire développeur web",
      company: "Agence Kamer Pixel",
      location: "Yaoundé",
      start: "2024-07-01",
      end: "2024-09-30",
      description:
        "Intégration de maquettes responsive et corrections de bogues JavaScript.",
    },
    edu: {
      institution: "Université de Yaoundé I",
      degree: "Licence en informatique",
      field: "Informatique",
      start: 2021,
      end: null,
    },
    portfolio: {
      title: "Site de réservation pour un salon de coiffure",
      description:
        "Site responsive en HTML, CSS et JavaScript avec formulaire de réservation.",
      url: "https://example.com/portfolio/salon",
    },
  },
  christelle: {
    name: "Christelle Mbarga",
    handle: "demo-christelle",
    locale: "fr",
    city: "Douala",
    region: "Littoral",
    personas: ["learner"],
    goals: ["find_job"],
    open: false,
    headline: "Responsable RH · Kamer Digital Solutions",
    bio: "Je recrute des profils numériques et commerciaux pour Kamer Digital Solutions à Douala et Yaoundé.",
    skills: [
      ["recruitment", 4],
      ["communication", 4],
      ["team-leadership", 3],
    ],
    exp: {
      title: "Responsable des ressources humaines",
      company: "Kamer Digital Solutions",
      location: "Douala",
      start: "2021-03-01",
      end: null,
      description:
        "Recrutement, intégration et suivi des équipes commerciales et techniques.",
    },
    edu: {
      institution: "Institut Universitaire de la Côte",
      degree: "Master en gestion des ressources humaines",
      field: "GRH",
      start: 2016,
      end: 2018,
    },
    portfolio: null,
  },
  didier: {
    name: "Didier Fotso",
    handle: "demo-didier",
    locale: "fr",
    city: "Douala",
    region: "Littoral",
    personas: ["mentor", "instructor"],
    goals: ["find_mentor"],
    open: false,
    headline: "Consultant en création d'entreprise · mentor",
    bio: "Dix ans d'accompagnement de petites entreprises camerounaises : validation d'idées, plans d'affaires, gestion de trésorerie.",
    skills: [
      ["entrepreneurship", 5],
      ["business-planning", 5],
      ["budgeting", 4],
      ["communication", 4],
    ],
    exp: {
      title: "Consultant indépendant",
      company: "Fotso Conseil",
      location: "Douala",
      start: "2015-01-01",
      end: null,
      description:
        "Accompagnement de porteurs de projets et formation en gestion d'entreprise.",
    },
    edu: {
      institution: "ESSEC Douala",
      degree: "Master en gestion",
      field: "Management",
      start: 2008,
      end: 2010,
    },
    portfolio: null,
  },
  estelle: {
    name: "Estelle Nkodo",
    handle: "demo-estelle",
    locale: "fr",
    city: "Douala",
    region: "Littoral",
    personas: ["entrepreneur"],
    goals: ["start_business", "find_mentor"],
    open: false,
    headline: "Fondatrice de FreshBox Douala · produits frais livrés",
    bio: "Je livre des paniers de fruits et légumes frais directement des producteurs de l'Ouest aux familles de Douala.",
    skills: [
      ["entrepreneurship", 3],
      ["customer-relationship-management", 3],
      ["cold-chain-logistics", 2],
    ],
    exp: {
      title: "Fondatrice",
      company: "FreshBox Douala",
      location: "Douala",
      start: "2024-01-01",
      end: null,
      description:
        "Lancement d'un service d'abonnement de paniers frais livrés à domicile.",
    },
    edu: {
      institution: "Université de Dschang",
      degree: "Licence en agronomie",
      field: "Agronomie",
      start: 2016,
      end: 2019,
    },
    portfolio: null,
  },
  fabrice: {
    name: "Fabrice Essomba",
    handle: "demo-fabrice",
    locale: "fr",
    city: "Douala",
    region: "Littoral",
    personas: ["instructor"],
    goals: ["learn_skills"],
    open: false,
    headline: "Formateur en numérique · ISMN Douala",
    bio: "Formateur en bureautique, marketing digital et développement web auprès de jeunes et de professionnels.",
    skills: [
      ["microsoft-excel", 5],
      ["digital-marketing", 4],
      ["javascript", 4],
      ["html-and-css", 5],
    ],
    exp: {
      title: "Formateur numérique",
      company: "Institut Supérieur des Métiers du Numérique de Douala",
      location: "Douala",
      start: "2019-09-01",
      end: null,
      description:
        "Animation de formations en bureautique, marketing digital et programmation web.",
    },
    edu: {
      institution: "École Nationale Supérieure Polytechnique de Yaoundé",
      degree: "Diplôme d'ingénieur",
      field: "Informatique",
      start: 2010,
      end: 2015,
    },
    portfolio: null,
  },
  patricia: {
    name: "Patricia Kamga",
    handle: "demo-patricia",
    locale: "fr",
    city: "Bafoussam",
    region: "Ouest",
    personas: ["learner", "job_seeker", "worker"],
    goals: ["find_job", "get_clients", "start_business"],
    open: true,
    privateProfile: true,
    headline: "Comptable débutante et designer graphique freelance",
    bio: "Titulaire d'un BTS en comptabilité, je réalise aussi des logos et affiches pour de petits commerces.",
    skills: [
      ["bookkeeping", 3],
      ["microsoft-excel", 3],
      ["graphic-design", 3],
      ["logo-design", 3],
    ],
    exp: {
      title: "Assistante comptable (stage)",
      company: "Cabinet Tchinda & Associés",
      location: "Bafoussam",
      start: "2024-03-01",
      end: "2024-08-31",
      description:
        "Saisie des écritures, rapprochements bancaires et classement des pièces.",
    },
    edu: {
      institution: "Institut Supérieur de Commerce de Bafoussam",
      degree: "BTS Comptabilité et gestion",
      field: "Comptabilité",
      start: 2021,
      end: 2023,
    },
    portfolio: {
      title: "Identité visuelle pour un restaurant",
      description:
        "Logo, carte de visite et affiche pour un restaurant de Bafoussam.",
      url: "https://example.com/portfolio/restaurant",
    },
  },
  samuel: {
    name: "Samuel Ekane",
    handle: "demo-samuel",
    locale: "en",
    city: "Buea",
    region: "Southwest",
    personas: ["worker", "job_seeker"],
    goals: ["get_clients", "find_job"],
    open: true,
    headline: "Electrician and solar installer · Buea",
    bio: "Certified electrician with six years of experience in house wiring and small solar installations across the Southwest region.",
    skills: [
      ["residential-electrical-wiring", 4],
      ["solar-panel-installation", 3],
      ["communication", 3],
    ],
    exp: {
      title: "Electrician",
      company: "Mount Fako Electricals",
      location: "Buea",
      start: "2018-05-01",
      end: null,
      description:
        "House wiring, maintenance and installation of small solar systems for homes and shops.",
    },
    edu: {
      institution: "Government Technical High School Buea",
      degree: "GCE Advanced Level, Technical",
      field: "Electrical Engineering",
      start: 2012,
      end: 2015,
    },
    portfolio: null,
  },
};
const email = (k) => `demo+${k}${DEMO_DOMAIN}`;
const password =
  process.env.DEMO_PASSWORD && process.env.DEMO_PASSWORD.length >= 8
    ? process.env.DEMO_PASSWORD
    : undefined;
const id = {}; // key -> auth user id

const existing = new Map(
  (await listDemoUsers(admin)).map((u) => [u.email.toLowerCase(), u]),
);
for (const [k, u] of Object.entries(U)) {
  let user = existing.get(email(k));
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email: email(k),
      email_confirm: true,
      ...(password ? { password } : {}),
      user_metadata: { full_name: u.name, locale: u.locale },
    });
    if (error) throw new Error(`createUser ${k}: ${error.message}`);
    user = data.user;
    counts["auth.users (created)"] = (counts["auth.users (created)"] ?? 0) + 1;
  } else if (password) {
    await admin.auth.admin.updateUserById(user.id, { password });
  }
  id[k] = user.id;
}

// profiles (row auto-created by the handle_new_user trigger; we complete it)
for (const [k, u] of Object.entries(U)) {
  const vis = {
    profile: u.privateProfile ? "private" : "public",
    bio: "public",
    skills: "public",
    experience: "public",
    education: "public",
    portfolio: "public",
    credentials: "public",
  };
  const { error } = await admin
    .from("profiles")
    .update({
      handle: u.handle,
      full_name: u.name,
      headline: u.headline,
      bio: u.bio,
      region: u.region,
      city: u.city,
      locale: u.locale,
      goals: u.goals,
      open_to_work: u.open,
      visibility: vis,
      onboarding_step: 6,
      country_code: "CM",
    })
    .eq("id", id[k]);
  if (error) throw new Error(`profiles ${k}: ${error.message}`);
  counts.profiles = (counts.profiles ?? 0) + 1;
}
await up(
  "user_personas",
  Object.entries(U).flatMap(([k, u]) =>
    u.personas.map((p) => ({ user_id: id[k], persona: p })),
  ),
  "user_id,persona",
);
await up(
  "consents",
  Object.keys(U).flatMap((k) =>
    ["terms", "privacy"].map((kind) => ({
      id: uid(`consent:${k}:${kind}`),
      user_id: id[k],
      kind,
      version: "demo",
      granted: true,
    })),
  ),
);

// skills
const { data: skillRows, error: skErr } = await admin
  .from("skills")
  .select("id, slug");
if (skErr) throw skErr;
const skill = new Map(skillRows.map((s) => [s.slug, s.id]));
const missing = new Set();
const sk = (slug) => {
  const v = skill.get(slug);
  if (!v) missing.add(slug);
  return v;
};
await up(
  "user_skills",
  Object.entries(U)
    .flatMap(([k, u]) =>
      u.skills.map(([s, l]) => ({
        user_id: id[k],
        skill_id: sk(s),
        level: l,
        source: "self",
      })),
    )
    .filter((r) => r.skill_id),
  "user_id,skill_id",
);
await up(
  "experiences",
  Object.entries(U).map(([k, u]) => ({
    id: uid(`exp:${k}`),
    user_id: id[k],
    title: u.exp.title,
    company: u.exp.company,
    location: u.exp.location,
    start_date: u.exp.start,
    end_date: u.exp.end,
    description: u.exp.description,
  })),
);
await up(
  "educations",
  Object.entries(U).map(([k, u]) => ({
    id: uid(`edu:${k}`),
    user_id: id[k],
    institution: u.edu.institution,
    degree: u.edu.degree,
    field: u.edu.field,
    start_year: u.edu.start,
    end_year: u.edu.end,
  })),
);
await up(
  "portfolio_items",
  Object.entries(U)
    .filter(([, u]) => u.portfolio)
    .map(([k, u]) => ({
      id: uid(`pf:${k}`),
      user_id: id[k],
      title: u.portfolio.title,
      description: u.portfolio.description,
      url: u.portfolio.url,
      visibility: "public",
    })),
);
await up(
  "endorsements",
  [
    {
      endorser_id: id.didier,
      user_id: id.aminatou,
      skill_id: sk("communication"),
      comment:
        "Communication claire et professionnelle lors de nos échanges de mentorat.",
    },
    {
      endorser_id: id.fabrice,
      user_id: id.brice,
      skill_id: sk("javascript"),
      comment: "Apprend vite et rend un travail soigné.",
    },
    {
      endorser_id: id.fabrice,
      user_id: id.patricia,
      skill_id: sk("microsoft-excel"),
      comment: "Très bonne maîtrise des formules et des tableaux.",
    },
  ].filter((r) => r.skill_id),
  "endorser_id,user_id,skill_id",
);

// ---------------------------------------------------------- organizations
const ORG = { kamer: uid("org:kamer"), ismn: uid("org:ismn") };
await up("organizations", [
  {
    id: ORG.kamer,
    type: "company",
    name: "Kamer Digital Solutions",
    slug: "demo-kamer-digital",
    description:
      "Agence numérique basée à Douala : sites web, applications mobiles, marketing digital et support informatique pour les PME d'Afrique centrale. (Organisation de démonstration)",
    website: "https://example.com/kamer-digital",
    email: `contact${DEMO_DOMAIN}`,
    city: "Douala",
    address: "Rue Joss, Bonanjo",
    size_range: "11-50",
    industry: "Technologies de l'information",
    verification: "verified",
    verified_at: ago(30),
    created_by: id.christelle,
  },
  {
    id: ORG.ismn,
    type: "institution",
    name: "Institut Supérieur des Métiers du Numérique de Douala",
    slug: "demo-ismn-douala",
    description:
      "Établissement de formation professionnelle aux métiers du numérique : bureautique, marketing digital, développement web et maintenance informatique. (Organisation de démonstration)",
    website: "https://example.com/ismn",
    email: `contact-ismn${DEMO_DOMAIN}`,
    city: "Douala",
    address: "Akwa, Boulevard de la Liberté",
    size_range: "11-50",
    industry: "Formation professionnelle",
    verification: "verified",
    verified_at: ago(40),
    created_by: id.fabrice,
  },
]);
await up(
  "organization_members",
  [
    { org_id: ORG.kamer, user_id: id.christelle, role: "owner" },
    { org_id: ORG.ismn, user_id: id.fabrice, role: "owner" },
    { org_id: ORG.ismn, user_id: id.didier, role: "instructor" },
  ],
  "org_id,user_id",
);

// ---------------------------------------------------------------- academy
const catRows = await admin.from("skill_categories").select("id, slug");
const cat = new Map((catRows.data ?? []).map((c) => [c.slug, c.id]));
const lessonIds = {}; // course key -> [lesson ids in order, quiz lesson last]
const courseId = {};
const courseRows = [],
  modRows = [],
  lessonRows = [],
  skillLinks = [],
  quizRows = [],
  qRows = [],
  keyRows = [];
// originals + their translation twins (FR<->EN); same key scheme -> deterministic ids
for (const c of [...COURSES, ...TWINS]) {
  const cid = (courseId[c.key] = uid(`course:${c.key}`));
  let minutes = 5;
  c.modules.forEach((m) => m.lessons.forEach((l) => (minutes += l.min)));
  courseRows.push({
    id: cid,
    owner_org_id: c.org ? ORG[c.org] : null,
    instructor_id: id[c.instructor],
    instructor_name: U[c.instructor].name,
    slug: c.slug,
    title: c.title,
    subtitle: c.subtitle,
    description: c.description,
    language: c.lang,
    level: c.level,
    category_id: cat.get(c.category) ?? null,
    price_minor: c.price,
    currency: "XAF",
    status: "published",
    est_minutes: minutes,
    est_data_mb: 1,
    certificate_enabled: true,
    published_at: ago(20),
  });
  for (const s of c.skills)
    if (sk(s))
      skillLinks.push({ course_id: cid, skill_id: sk(s), level_gained: 3 });
  lessonIds[c.key] = [];
  c.modules.forEach((m, mi) => {
    const mid = uid(`mod:${c.key}:${mi}`);
    modRows.push({ id: mid, course_id: cid, position: mi, title: m.title });
    m.lessons.forEach((l, li) => {
      const lid = uid(`lesson:${c.key}:${mi}:${li}`);
      lessonIds[c.key].push(lid);
      lessonRows.push({
        id: lid,
        module_id: mid,
        course_id: cid,
        position: li,
        type: "text",
        title: l.t,
        content: { body: l.body },
        duration_sec: l.min * 60,
        size_mb: 0.1,
        is_preview: mi === 0 && li === 0,
      });
    });
  });
  // final quiz lesson, last module
  const lastIdx = c.modules.length - 1;
  const qlid = uid(`lesson:${c.key}:quiz`);
  lessonIds[c.key].push(qlid);
  lessonRows.push({
    id: qlid,
    module_id: uid(`mod:${c.key}:${lastIdx}`),
    course_id: cid,
    position: c.modules[lastIdx].lessons.length,
    type: "quiz",
    title: c.lang === "fr" ? "Quiz final" : "Final quiz",
    content: {},
    duration_sec: 300,
    size_mb: 0,
    is_preview: false,
  });
  const qzid = uid(`quiz:${c.key}`);
  quizRows.push({
    id: qzid,
    lesson_id: qlid,
    pass_mark: 60,
    max_attempts: 5,
    shuffle: true,
  });
  c.quiz.forEach((q, i) => {
    const qid = uid(`question:${c.key}:${i}`);
    qRows.push({
      id: qid,
      quiz_id: qzid,
      position: i,
      kind: q.kind,
      prompt: q.prompt,
      options: q.options,
      explanation: q.explanation ?? null,
      points: 1,
    });
    keyRows.push({ question_id: qid, answer: q.answer });
  });
}
await up("courses", courseRows);
await up("course_skills", skillLinks, "course_id,skill_id");
await up("course_modules", modRows);
await up("lessons", lessonRows);
await up("quizzes", quizRows);
await up("quiz_questions", qRows);
await up("quiz_answer_keys", keyRows, "question_id");

// cohort for the institution (Excel course) + enrollments, progress, reviews
const cohortId = uid("cohort:excel-demo");
await up("cohorts", [
  {
    id: cohortId,
    org_id: ORG.ismn,
    course_id: courseId.excel,
    name: "Promotion Excel – session de démonstration",
    starts_on: dateOnly(ago(10)),
    ends_on: dateOnly(ahead(50)),
    seat_limit: 30,
    created_by: id.fabrice,
  },
]);
await up(
  "cohort_members",
  ["aminatou", "brice", "patricia"].map((k) => ({
    cohort_id: cohortId,
    user_id: id[k],
  })),
  "cohort_id,user_id",
);
// [user, course, source, target progress %] -- never 100%: real certificates must come from the app.
const enr = [
  ["aminatou", "marketing", "free", 60],
  ["aminatou", "excel", "cohort", 40],
  ["aminatou", "career", "free", 80],
  ["brice", "web", "free", 0],
  ["brice", "business", "free", 50],
  ["brice", "excel", "cohort", 25],
  ["patricia", "excel", "cohort", 75],
  ["patricia", "marketing", "free", 20],
  ["samuel", "business", "free", 33],
  ["christelle", "career", "free", 80],
  // activity on the translation twins, so both languages show learners
  ["samuel", "marketing-en", "free", 50],
  ["christelle", "excel-en", "free", 30],
  ["patricia", "business-en", "free", 66],
  ["aminatou", "web-fr", "free", 25],
  ["brice", "career-fr", "free", 60],
];
const enrId = (u, c) => uid(`enroll:${u}:${c}`);
const progressRows = [];
const enrRows = enr.map(([u, c, source, pct]) => {
  const lessons = lessonIds[c];
  const doneCount = Math.min(
    lessons.length - 1,
    Math.floor((pct / 100) * lessons.length),
  );
  for (let i = 0; i < doneCount; i++)
    progressRows.push({
      enrollment_id: enrId(u, c),
      lesson_id: lessons[i],
      completed_at: ago(8 - Math.min(i, 7)),
      position_sec: 0,
    });
  return {
    id: enrId(u, c),
    course_id: courseId[c],
    user_id: id[u],
    source,
    progress_pct: Math.round((doneCount / lessons.length) * 100),
    last_lesson_id: lessons[Math.min(doneCount, lessons.length - 1)],
    cohort_id: source === "cohort" ? cohortId : null,
  };
});
await up("enrollments", enrRows);
await up("lesson_progress", progressRows, "enrollment_id,lesson_id");
await up(
  "course_reviews",
  [
    {
      course_id: courseId.marketing,
      user_id: id.aminatou,
      rating: 5,
      comment:
        "Très concret : j'ai appliqué les conseils sur WhatsApp Business dès la première semaine.",
    },
    {
      course_id: courseId.marketing,
      user_id: id.patricia,
      rating: 4,
      comment:
        "Clair et bien structuré. J'aurais aimé davantage d'exemples en vidéo.",
    },
    {
      course_id: courseId.excel,
      user_id: id.patricia,
      rating: 5,
      comment:
        "Le suivi de trésorerie est directement utilisable dans mon travail.",
    },
    {
      course_id: courseId.business,
      user_id: id.brice,
      rating: 5,
      comment:
        "Le calcul du seuil de rentabilité m'a beaucoup aidé pour mon projet.",
    },
    {
      course_id: courseId["marketing-en"],
      user_id: id.samuel,
      rating: 5,
      comment:
        "Very practical: I set up my WhatsApp Business catalogue the same week.",
    },
    {
      course_id: courseId["business-en"],
      user_id: id.patricia,
      rating: 4,
      comment:
        "Clear explanation of fixed and variable costs, with realistic examples.",
    },
    {
      course_id: courseId["career-fr"],
      user_id: id.brice,
      rating: 5,
      comment:
        "Très utile pour reconnaître les fausses offres d'emploi et préparer mes entretiens.",
    },
    {
      course_id: courseId.career,
      user_id: id.aminatou,
      rating: 4,
      comment:
        "Helpful checklist for avoiding job scams and preparing interviews.",
    },
  ],
  "course_id,user_id",
);

// -------------------------------------------------------------------- jobs
// Every text field is bilingual: French first, then English (labelled "FR" / "EN").
const bi = (fr, en) => `FR\n${fr}\n\n—\n\nEN\n${en}`;
const JOBS = [
  {
    k: "community-manager",
    title: "Community Manager (gestionnaire de communauté) / Community Manager",
    city: "Douala",
    workplace: "onsite",
    type: "full_time",
    min: 150000,
    max: 220000,
    exp: "junior",
    edu: "bachelor",
    skills: ["social-media-management", "content-marketing", "communication"],
    desc: bi(
      "Kamer Digital Solutions recherche un(e) Community Manager pour gérer la présence en ligne de ses clients (Facebook, Instagram, LinkedIn, WhatsApp Business) et de sa propre marque.",
      "Kamer Digital Solutions is looking for a Community Manager to manage the online presence of its clients (Facebook, Instagram, LinkedIn, WhatsApp Business) and of its own brand.",
    ),
    resp: bi(
      "Planifier et publier les contenus ; répondre aux messages ; produire un rapport mensuel de performance ; collaborer avec l'équipe design.",
      "Plan and publish content; reply to messages; produce a monthly performance report; work with the design team.",
    ),
    req: bi(
      "Licence en communication ou équivalent ; 1 an d'expérience ; excellente rédaction en français ; maîtrise de Canva ; l'anglais est un atout.",
      "Bachelor's degree in communication or equivalent; 1 year of experience; excellent writing skills in French; Canva proficiency; English is an asset.",
    ),
  },
  {
    k: "web-dev-junior",
    title: "Développeur(se) web junior (React) / Junior Web Developer (React)",
    city: "Yaoundé",
    workplace: "hybrid",
    type: "full_time",
    min: 200000,
    max: 300000,
    exp: "junior",
    edu: "bachelor",
    skills: ["react", "javascript", "html-and-css", "git-and-version-control"],
    desc: bi(
      "Rejoignez l'équipe produit de Kamer Digital Solutions pour développer des applications web pour des clients de la banque, du commerce et de l'éducation. Vous serez encadré(e) par un développeur senior.",
      "Join the product team at Kamer Digital Solutions to build web applications for clients in banking, retail and education. You will be mentored by a senior developer.",
    ),
    resp: bi(
      "Développer des interfaces React ; corriger des bogues ; écrire des tests ; participer aux revues de code.",
      "Build React interfaces; fix bugs; write tests; take part in code reviews.",
    ),
    req: bi(
      "Bonnes bases en JavaScript et HTML/CSS ; connaissance de React et Git ; portfolio ou projets personnels ; curiosité et goût du travail en équipe.",
      "Solid foundations in JavaScript and HTML/CSS; knowledge of React and Git; a portfolio or personal projects; curiosity and a taste for teamwork.",
    ),
  },
  {
    k: "stage-marketing",
    title: "Stagiaire marketing digital / Digital Marketing Intern",
    city: "Douala",
    workplace: "onsite",
    type: "internship",
    min: 50000,
    max: 50000,
    exp: "entry",
    edu: "secondary",
    skills: ["digital-marketing", "canva", "social-media-management"],
    desc: bi(
      "Stage de six mois au sein de l'équipe marketing : création de contenus, suivi des statistiques des réseaux sociaux, aide à l'organisation d'événements clients.",
      "Six-month internship in the marketing team: content creation, tracking social media statistics, and helping to organise client events.",
    ),
    resp: bi(
      "Créer des visuels simples ; programmer des publications ; assister l'équipe lors des événements.",
      "Create simple visuals; schedule posts; assist the team during events.",
    ),
    req: bi(
      "Étudiant(e) ou jeune diplômé(e) en communication, marketing ou gestion ; créativité ; bonne présentation.",
      "Student or recent graduate in communication, marketing or management; creativity; a professional appearance.",
    ),
  },
  {
    k: "assistant-rh",
    title: "Assistant(e) ressources humaines / Human Resources Assistant",
    city: "Douala",
    workplace: "onsite",
    type: "full_time",
    min: 120000,
    max: 160000,
    exp: "entry",
    edu: "bachelor",
    skills: ["recruitment", "microsoft-excel", "communication"],
    desc: bi(
      "Vous soutenez la responsable RH dans le recrutement, l'intégration des nouveaux salariés et la tenue des dossiers du personnel dans un environnement dynamique.",
      "You support the HR manager with recruitment, onboarding of new employees and keeping staff records in a dynamic environment.",
    ),
    resp: bi(
      "Publier les offres ; planifier les entretiens ; préparer les contrats ; mettre à jour le tableau de suivi du personnel.",
      "Publish job offers; schedule interviews; prepare contracts; update the staff tracking sheet.",
    ),
    req: bi(
      "Licence en RH, gestion ou droit ; bonne maîtrise d'Excel et Word ; sens de la confidentialité.",
      "Bachelor's degree in HR, management or law; good command of Excel and Word; a sense of confidentiality.",
    ),
  },
  {
    k: "support-it",
    title: "Technicien(ne) support informatique / IT Support Technician",
    city: "Yaoundé",
    workplace: "onsite",
    type: "full_time",
    min: 130000,
    max: 180000,
    exp: "junior",
    edu: "vocational",
    skills: [
      "help-desk-support",
      "network-administration",
      "computer-hardware-repair",
    ],
    desc: bi(
      "Assurez l'assistance de premier niveau pour les clients de l'entreprise : diagnostic, maintenance des postes, installation de réseaux locaux et suivi des tickets.",
      "Provide first-line support for the company's clients: diagnosis, workstation maintenance, local network installation and ticket follow-up.",
    ),
    resp: bi(
      "Répondre aux demandes ; maintenir les postes et imprimantes ; installer et surveiller les réseaux Wi-Fi ; documenter les interventions.",
      "Answer support requests; maintain computers and printers; install and monitor Wi-Fi networks; document interventions.",
    ),
    req: bi(
      "BTS ou DUT en informatique ; 1 an d'expérience ; permis de conduire apprécié.",
      "BTS or DUT in IT; 1 year of experience; a driving licence is appreciated.",
    ),
  },
  {
    k: "comptable-junior",
    title: "Comptable junior / Junior Accountant",
    city: "Douala",
    workplace: "onsite",
    type: "full_time",
    min: 140000,
    max: 190000,
    exp: "junior",
    edu: "vocational",
    skills: ["bookkeeping", "ohada-accounting", "microsoft-excel"],
    desc: bi(
      "Participez à la tenue de la comptabilité de l'entreprise selon le référentiel OHADA : saisie, rapprochements bancaires, préparation des déclarations avec l'appui de l'expert-comptable.",
      "Help keep the company's books according to the OHADA framework: data entry, bank reconciliations and preparation of tax filings with the support of the chartered accountant.",
    ),
    resp: bi(
      "Saisir les écritures ; effectuer les rapprochements ; classer les pièces ; préparer les états mensuels.",
      "Record journal entries; carry out reconciliations; file supporting documents; prepare monthly statements.",
    ),
    req: bi(
      "BTS ou licence en comptabilité ; connaissance d'un logiciel comptable (Sage) ; rigueur et discrétion.",
      "BTS or bachelor's degree in accounting; knowledge of accounting software (Sage); rigour and discretion.",
    ),
  },
  {
    k: "designer-freelance",
    title:
      "Designer graphique (mission freelance) / Graphic Designer (freelance assignment)",
    city: "Douala",
    workplace: "remote",
    type: "freelance",
    min: 80000,
    max: 150000,
    period: "project",
    exp: "junior",
    edu: "none",
    skills: ["graphic-design", "logo-design", "canva"],
    desc: bi(
      "Mission freelance de trois semaines : création de l'identité visuelle d'un nouveau produit (logo, charte, modèles de publications). Travail 100 % à distance avec deux points de suivi par semaine.",
      "Three-week freelance assignment: creating the visual identity of a new product (logo, brand guidelines, post templates). 100% remote work with two check-ins per week.",
    ),
    resp: bi(
      "Proposer trois pistes de logo ; livrer la charte graphique ; produire dix modèles de publications.",
      "Propose three logo concepts; deliver the brand guidelines; produce ten post templates.",
    ),
    req: bi(
      "Portfolio de projets réels ; maîtrise d'Illustrator, Photoshop ou Canva ; respect des délais.",
      "Portfolio of real projects; proficiency in Illustrator, Photoshop or Canva; ability to meet deadlines.",
    ),
  },
  {
    k: "agent-commercial",
    title: "Agent commercial terrain / Field Sales Agent",
    city: "Yaoundé",
    workplace: "onsite",
    type: "contract",
    min: 100000,
    max: 140000,
    exp: "entry",
    edu: "secondary",
    skills: [
      "sales-prospecting",
      "negotiation",
      "customer-relationship-management",
    ],
    desc: bi(
      "Prospectez et fidélisez de petites entreprises dans les quartiers de Yaoundé pour promouvoir nos offres de services numériques. Contrat de 12 mois renouvelable avec commissions sur les ventes.",
      "Prospect and retain small businesses in the neighbourhoods of Yaoundé to promote our digital services. Renewable 12-month contract with sales commissions.",
    ),
    resp: bi(
      "Visiter les clients ; présenter les offres ; remonter les besoins ; suivre les relances dans le CRM.",
      "Visit customers; present our offers; report customer needs; track follow-ups in the CRM.",
    ),
    req: bi(
      "Bac ou équivalent ; aisance relationnelle ; bonne connaissance de la ville ; esprit d'équipe.",
      "High-school diploma (Baccalauréat) or equivalent; good interpersonal skills; good knowledge of the city; team spirit.",
    ),
  },
  {
    k: "data-entry-remote",
    title:
      "Agent de saisie de données (télétravail) / Data Entry Clerk (remote)",
    city: null,
    workplace: "remote",
    type: "part_time",
    min: 60000,
    max: 80000,
    exp: "entry",
    edu: "secondary",
    skills: ["data-entry", "microsoft-excel", "typing"],
    desc: bi(
      "Poste à temps partiel en télétravail : saisie, vérification et nettoyage de bases de données clients dans Excel, avec contrôle qualité hebdomadaire par un responsable.",
      "Part-time remote position: entering, checking and cleaning customer databases in Excel, with a weekly quality check by a supervisor.",
    ),
    resp: bi(
      "Saisir 150 fiches par jour ; corriger les doublons ; respecter la confidentialité des données.",
      "Enter 150 records per day; fix duplicates; respect data confidentiality.",
    ),
    req: bi(
      "Frappe rapide et précise ; maîtrise d'Excel ; ordinateur et connexion internet stable.",
      "Fast and accurate typing; Excel proficiency; own computer and a stable internet connection.",
    ),
  },
  {
    k: "apprenti-solaire",
    title:
      "Apprenti(e) technicien(ne) en solaire / Solar Technician Apprentice",
    city: "Buea",
    workplace: "onsite",
    type: "apprenticeship",
    min: 40000,
    max: 40000,
    exp: "entry",
    edu: "secondary",
    skills: ["solar-panel-installation", "residential-electrical-wiring"],
    desc: bi(
      "Programme d'apprentissage de douze mois pour apprendre l'installation de systèmes solaires domestiques aux côtés de techniciens certifiés, avec formation sécurité incluse.",
      "Twelve-month apprenticeship programme to learn how to install home solar systems alongside certified technicians, with safety training included.",
    ),
    resp: bi(
      "Assister aux installations ; préparer le matériel ; apprendre les contrôles de sécurité.",
      "Assist with installations; prepare equipment; learn safety checks.",
    ),
    req: bi(
      "Niveau Probatoire ou équivalent ; intérêt pour l'électricité ; bonne condition physique.",
      "Probatoire level or equivalent; interest in electrical work; good physical fitness.",
    ),
  },
  {
    k: "customer-service-en",
    title:
      "Agent(e) support client (anglais/français) / Customer Support Agent (English/French)",
    city: "Douala",
    workplace: "hybrid",
    type: "full_time",
    min: 130000,
    max: 170000,
    exp: "entry",
    edu: "secondary",
    skills: [
      "communication",
      "customer-relationship-management",
      "call-centre-operations",
    ],
    desc: bi(
      "Support clients anglophones et francophones par téléphone, e-mail et chat pour nos produits numériques. Formation initiale rémunérée de deux semaines et horaires par équipes.",
      "Support for English- and French-speaking customers by phone, e-mail and chat for our digital products. Two-week salaried initial training and shift-based schedules.",
    ),
    resp: bi(
      "Répondre aux demandes ; documenter les incidents ; transmettre les cas complexes ; maintenir un haut niveau de satisfaction.",
      "Answer customer requests; document incidents; escalate complex cases; maintain a high level of satisfaction.",
    ),
    req: bi(
      "Bilingue anglais/français ; bonne élocution ; ordinateur ; patience et empathie.",
      "Bilingual English/French; clear speaking voice; own computer; patience and empathy.",
    ),
  },
];
const REGION = { Douala: "Littoral", Yaoundé: "Centre", Buea: "Southwest" };
const jobId = (k) => uid(`job:${k}`);
await up(
  "jobs",
  JOBS.map((j, i) => ({
    id: jobId(j.k),
    org_id: ORG.kamer,
    posted_by: id.christelle,
    title: j.title,
    description: j.desc,
    responsibilities: j.resp,
    requirements: j.req,
    type: j.type,
    workplace: j.workplace,
    country_code: "CM",
    region: REGION[j.city] ?? null,
    city: j.city,
    salary_min_minor: j.min,
    salary_max_minor: j.max,
    currency: "XAF",
    salary_period: j.period ?? "month",
    salary_visible: true,
    experience_level: j.exp,
    education_level: j.edu,
    languages: ["fr", "en"],
    openings: 1 + (i % 3),
    apply_method: "platform",
    status: "published",
    review_notes: "Offre de démonstration approuvée.",
    published_at: ago(i + 1),
    expires_at: ahead(30 - i),
  })),
);
await up(
  "job_skills",
  JOBS.flatMap((j) =>
    j.skills
      .filter((s) => sk(s))
      .map((s, i) => ({
        job_id: jobId(j.k),
        skill_id: sk(s),
        required: i < 2,
        min_level: 2,
      })),
  ),
  "job_id,skill_id",
);
await up(
  "saved_jobs",
  [
    ["aminatou", "assistant-rh"],
    ["aminatou", "stage-marketing"],
    ["brice", "web-dev-junior"],
    ["patricia", "comptable-junior"],
    ["patricia", "designer-freelance"],
    ["samuel", "apprenti-solaire"],
  ].map(([u, j]) => ({ user_id: id[u], job_id: jobId(j) })),
  "user_id,job_id",
);
await up("job_alerts", [
  {
    id: uid("alert:aminatou"),
    user_id: id.aminatou,
    name: "Marketing à Douala",
    query: "marketing",
    filters: { city: "Douala" },
    frequency: "weekly",
    channels: ["in_app"],
  },
]);

const APPS = [
  [
    "aminatou",
    "community-manager",
    "interview",
    82,
    "Bonjour, ma pratique de la gestion de pages de boutiques à Douala correspond bien à ce poste. Je suis disponible immédiatement.",
  ],
  [
    "aminatou",
    "stage-marketing",
    "applied",
    74,
    "Je souhaite compléter ma formation par un stage au sein de votre équipe marketing.",
  ],
  [
    "brice",
    "web-dev-junior",
    "screening",
    78,
    "Mon stage chez Kamer Pixel m'a permis de pratiquer React et Git ; mon portfolio est disponible sur ma fiche Carreraa.",
  ],
  [
    "patricia",
    "comptable-junior",
    "offer",
    85,
    "Mon stage en cabinet m'a formée à la saisie OHADA et aux rapprochements bancaires.",
  ],
  [
    "patricia",
    "designer-freelance",
    "rejected",
    55,
    "Je réalise des logos pour de petits commerces depuis deux ans.",
  ],
  [
    "samuel",
    "apprenti-solaire",
    "applied",
    70,
    "I have six years of electrical experience and can mentor new apprentices.",
  ],
];
const appId = (u, j) => uid(`app:${u}:${j}`);
await up(
  "applications",
  APPS.map(([u, j, status, score, cover], i) => ({
    id: appId(u, j),
    job_id: jobId(j),
    applicant_id: id[u],
    status,
    cover_letter: cover,
    match_score: score,
    source: "platform",
    created_at: ago(6 - i * 0.5),
    updated_at: ago(2),
  })),
);
const events = [];
for (const [u, j, status] of APPS) {
  events.push({
    id: uid(`appev:${u}:${j}:0`),
    application_id: appId(u, j),
    actor_id: id[u],
    kind: "status_change",
    from_status: null,
    to_status: "applied",
    body: null,
    created_at: ago(5),
  });
  const chain =
    {
      screening: ["screening"],
      interview: ["screening", "interview"],
      offer: ["screening", "interview", "offer"],
      rejected: ["screening", "rejected"],
    }[status] ?? [];
  let prev = "applied";
  chain.forEach((to, i) => {
    events.push({
      id: uid(`appev:${u}:${j}:${i + 1}`),
      application_id: appId(u, j),
      actor_id: id.christelle,
      kind: "status_change",
      from_status: prev,
      to_status: to,
      body: null,
      created_at: ago(4 - i),
    });
    prev = to;
  });
}
events.push({
  id: uid("appev:note:1"),
  application_id: appId("aminatou", "community-manager"),
  actor_id: id.christelle,
  kind: "note",
  from_status: null,
  to_status: null,
  body: "Profil solide, bonne expérience sur WhatsApp Business. À rencontrer cette semaine.",
  created_at: ago(3),
});
await up("application_events", events);
await up(
  "application_reviews",
  [
    {
      application_id: appId("aminatou", "community-manager"),
      rating: 4,
      updated_by: id.christelle,
    },
    {
      application_id: appId("patricia", "comptable-junior"),
      rating: 5,
      updated_by: id.christelle,
    },
  ],
  "application_id",
);
await up("interviews", [
  {
    id: uid("interview:aminatou"),
    application_id: appId("aminatou", "community-manager"),
    scheduled_at: ahead(3, 9),
    duration_min: 45,
    mode: "video",
    location_or_link: "https://meet.example.com/kamer-demo-entretien",
    interviewer_ids: [id.christelle],
    status: "scheduled",
    created_by: id.christelle,
  },
]);

// ----------------------------------------------------------------- network
await up(
  "connections",
  [
    ["aminatou", "brice", "accepted"],
    ["aminatou", "didier", "accepted"],
    ["brice", "estelle", "accepted"],
    ["fabrice", "didier", "accepted"],
    ["patricia", "aminatou", "pending"],
    ["samuel", "christelle", "pending"],
    ["estelle", "didier", "accepted"],
  ].map(([a, b, s]) => ({
    id: uid(`conn:${a}:${b}`),
    requester_id: id[a],
    addressee_id: id[b],
    status: s,
    responded_at: s === "accepted" ? ago(5) : null,
  })),
);
await up(
  "follows",
  [
    ["aminatou", "didier"],
    ["aminatou", "fabrice"],
    ["brice", "didier"],
    ["brice", "fabrice"],
    ["patricia", "christelle"],
    ["samuel", "christelle"],
    ["estelle", "didier"],
    ["aminatou", "estelle"],
  ].map(([a, b]) => ({ follower_id: id[a], followee_id: id[b] })),
  "follower_id,followee_id",
);
const G = {
  ent: uid("group:entrepreneurs-douala"),
  tech: uid("group:tech-jobs-cameroon"),
};
await up("groups", [
  {
    id: G.ent,
    slug: "demo-entrepreneurs-douala",
    name: "Entrepreneurs de Douala / Douala Entrepreneurs",
    description: bi(
      "Échangez conseils, adresses de fournisseurs et retours d'expérience entre créateurs d'entreprise de Douala.",
      "Share advice, supplier contacts and lessons learned among business founders in Douala.",
    ),
    created_by: id.didier,
  },
  {
    id: G.tech,
    slug: "demo-tech-jobs-cameroon",
    name: "Tech & jobs Cameroun / Tech & Jobs Cameroon",
    description: bi(
      "Offres, conseils de carrière et entraide pour les métiers du numérique au Cameroun.",
      "Job offers, career advice and mutual support for digital professions in Cameroon.",
    ),
    created_by: id.fabrice,
  },
]);
await up(
  "group_members",
  [
    [G.ent, "didier", "owner"],
    [G.ent, "estelle", "member"],
    [G.ent, "brice", "member"],
    [G.ent, "aminatou", "member"],
    [G.ent, "patricia", "member"],
    [G.tech, "fabrice", "owner"],
    [G.tech, "brice", "member"],
    [G.tech, "aminatou", "member"],
    [G.tech, "christelle", "member"],
    [G.tech, "samuel", "member"],
  ].map(([g, u, role]) => ({ group_id: g, user_id: id[u], role })),
  "group_id,user_id",
);
const P = (k) => uid(`post:${k}`);
await up(
  "posts",
  [
    {
      k: "welcome-ent",
      a: "didier",
      g: G.ent,
      d: 9,
      body: bi(
        "Bienvenue dans le groupe ! Présentez-vous en deux phrases : votre activité, votre ville et le principal défi que vous rencontrez en ce moment.",
        "Welcome to the group! Introduce yourself in two sentences: your business, your city and the main challenge you face right now.",
      ),
    },
    {
      k: "tip-pricing",
      a: "didier",
      g: G.ent,
      d: 6,
      body: bi(
        "Astuce de la semaine : calculez votre prix de revient avant de fixer votre prix de vente. Beaucoup de commerçants oublient d'inclure le transport et l'emballage.",
        "Tip of the week: work out your cost price before setting your selling price. Many traders forget to include transport and packaging.",
      ),
    },
    {
      k: "freshbox",
      a: "estelle",
      g: G.ent,
      d: 3,
      body: bi(
        "FreshBox Douala atteint 40 abonnés cette semaine ! Merci pour vos conseils. Prochaine étape : une deuxième tournée de livraison à Bonamoussadi.",
        "FreshBox Douala reached 40 subscribers this week! Thank you for your advice. Next step: a second delivery round in Bonamoussadi.",
      ),
    },
    {
      k: "tech-offer",
      a: "christelle",
      g: G.tech,
      d: 4,
      body: bi(
        "Kamer Digital Solutions recrute plusieurs profils à Douala et Yaoundé. Consultez les offres dans l'onglet Emplois et postulez directement depuis votre passeport de compétences.",
        "Kamer Digital Solutions is hiring several profiles in Douala and Yaoundé. Check the offers in the Jobs tab and apply directly from your skills passport.",
      ),
    },
    {
      k: "tech-tip",
      a: "fabrice",
      g: G.tech,
      d: 2,
      body: bi(
        "Conseil pour les juniors : un petit projet publié vaut mieux que dix cours suivis. Publiez votre travail dans votre portfolio Carreraa et partagez le lien dans vos candidatures.",
        "Advice for juniors: one small published project is worth more than ten courses taken. Publish your work in your Carreraa portfolio and share the link in your applications.",
      ),
    },
    {
      k: "global-cert",
      a: "aminatou",
      g: null,
      d: 1,
      body: bi(
        "J'ai terminé la moitié du cours « Marketing digital : les bases » ! La leçon sur le catalogue WhatsApp Business m'a déjà apporté mes premières commandes.",
        'I have finished half of the "Digital Marketing: The Basics" course! The lesson on the WhatsApp Business catalogue has already brought me my first orders.',
      ),
    },
    {
      k: "global-en",
      a: "samuel",
      g: null,
      d: 1,
      body: bi(
        "Je cherche des apprentis intéressés par l'installation solaire à Buea. Écrivez-moi si vous voulez apprendre le métier sur des projets réels.",
        "Looking for apprentices interested in solar installation in Buea. Message me if you want to learn the trade on real projects.",
      ),
    },
  ].map((p) => ({
    id: P(p.k),
    author_id: id[p.a],
    group_id: p.g,
    body: p.body,
    created_at: ago(p.d),
  })),
);
await up(
  "post_comments",
  [
    [
      "freshbox",
      "didier",
      "Bravo Estelle ! Pensez à noter vos coûts de livraison par tournée pour vérifier la rentabilité.",
    ],
    [
      "freshbox",
      "aminatou",
      "Félicitations ! Je peux vous aider pour les visuels de vos paniers si besoin.",
    ],
    [
      "tip-pricing",
      "estelle",
      "Très juste : j'ai ajusté mes prix après avoir compté l'emballage.",
    ],
    [
      "global-cert",
      "fabrice",
      "Excellent progrès, Aminatou. Continuez avec le quiz final !",
    ],
    [
      "tech-offer",
      "brice",
      "Merci Christelle, j'ai postulé pour le poste de développeur junior.",
    ],
  ].map(([p, a, body], i) => ({
    id: uid(`comment:${i}`),
    post_id: P(p),
    author_id: id[a],
    body,
    created_at: ago(1, i),
  })),
);
await up(
  "post_likes",
  [
    ["freshbox", "didier"],
    ["freshbox", "aminatou"],
    ["freshbox", "brice"],
    ["tip-pricing", "estelle"],
    ["tip-pricing", "brice"],
    ["tech-offer", "aminatou"],
    ["tech-offer", "patricia"],
    ["global-cert", "didier"],
    ["global-cert", "fabrice"],
    ["tech-tip", "brice"],
  ].map(([p, u]) => ({ post_id: P(p), user_id: id[u] })),
  "post_id,user_id",
);

const E = (k) => uid(`event:${k}`);
await up("events", [
  {
    id: E("webinar-cv"),
    host_id: id.fabrice,
    group_id: G.tech,
    title:
      "Atelier en ligne : réussir son CV et ses entretiens / Online Workshop: Nailing Your CV and Interviews",
    description: bi(
      "Une heure pour revoir la structure d'un CV, répéter les réponses clés et repérer les offres frauduleuses. Questions ouvertes à la fin.",
      "One hour to review the structure of a CV, practise key answers and spot fraudulent offers. Open questions at the end.",
    ),
    mode: "online",
    url: "https://meet.example.com/atelier-cv",
    starts_at: ahead(5, 14),
    ends_at: ahead(5, 15),
    capacity: 100,
  },
  {
    id: E("meetup-douala"),
    host_id: id.didier,
    group_id: G.ent,
    title:
      "Rencontre des entrepreneurs de Douala / Douala Entrepreneurs Meetup",
    description: bi(
      "Réseautage, retours d'expérience de deux fondateurs et séance de questions-réponses avec un mentor. Entrée gratuite, places limitées.",
      "Networking, lessons learned from two founders and a Q&A session with a mentor. Free entry, limited seats.",
    ),
    mode: "offline",
    location: "Espace de coworking, Bonanjo, Douala",
    starts_at: ahead(12, 16),
    ends_at: ahead(12, 19),
    capacity: 40,
  },
  {
    id: E("open-day"),
    host_id: id.christelle,
    group_id: null,
    title:
      "Journée portes ouvertes Kamer Digital Solutions / Kamer Digital Solutions Open Day",
    description: bi(
      "Découvrez nos métiers, rencontrez l'équipe et déposez votre candidature sur place. Pensez à apporter votre CV à jour.",
      "Discover our jobs, meet the team and submit your application on site. Remember to bring an up-to-date CV.",
    ),
    mode: "offline",
    location: "Rue Joss, Bonanjo, Douala",
    starts_at: ahead(20, 9),
    ends_at: ahead(20, 13),
    capacity: 80,
  },
]);
await up(
  "event_rsvps",
  [
    ["webinar-cv", "aminatou", "going"],
    ["webinar-cv", "brice", "going"],
    ["webinar-cv", "patricia", "interested"],
    ["meetup-douala", "estelle", "going"],
    ["meetup-douala", "aminatou", "interested"],
    ["meetup-douala", "brice", "going"],
    ["open-day", "aminatou", "going"],
    ["open-day", "samuel", "interested"],
  ].map(([e, u, s]) => ({ event_id: E(e), user_id: id[u], status: s })),
  "event_id,user_id",
);

const Q = (k) => uid(`question:net:${k}`);
const A = (k) => uid(`answer:${k}`);
await up(
  "questions",
  [
    {
      k: "price",
      a: "estelle",
      title:
        "Comment fixer le prix de mon abonnement de paniers ? / How do I set the price of my basket subscription?",
      body: bi(
        "Je livre des paniers de fruits et légumes à Douala. Je ne sais pas comment inclure le transport et les pertes dans mon prix. Comment faites-vous ?",
        "I deliver fruit and vegetable baskets in Douala. I don't know how to include transport and losses in my price. How do you do it?",
      ),
      d: 6,
    },
    {
      k: "cv",
      a: "patricia",
      title:
        "Faut-il mettre une photo sur son CV au Cameroun ? / Should you put a photo on your CV in Cameroon?",
      body: bi(
        "Je prépare mon CV pour postuler dans des entreprises de Douala. La photo est-elle obligatoire ou recommandée ?",
        "I am preparing my CV to apply to companies in Douala. Is a photo mandatory or recommended?",
      ),
      d: 4,
    },
    {
      k: "first-job",
      a: "brice",
      title:
        "Comment décrocher un premier emploi de développeur sans expérience ? / How do I land a first developer job without experience?",
      body: bi(
        "Je termine ma licence en informatique. Quels types de projets dois-je montrer pour convaincre un recruteur ?",
        "I am finishing my bachelor's degree in computer science. What kinds of projects should I show to convince a recruiter?",
      ),
      d: 2,
    },
  ].map((q) => ({
    id: Q(q.k),
    author_id: id[q.a],
    title: q.title,
    body: q.body,
    created_at: ago(q.d),
  })),
);
await up(
  "answers",
  [
    {
      k: "price-1",
      q: "price",
      a: "didier",
      body: bi(
        "Calculez le coût de revient d'un panier : produits, perte moyenne (10 à 15 %), emballage et transport par livraison. Ajoutez votre marge, puis comparez au prix des concurrents.",
        "Work out the cost price of a basket: products, average loss (10 to 15%), packaging and transport per delivery. Add your margin, then compare with competitors' prices.",
      ),
      d: 5,
    },
    {
      k: "price-2",
      q: "price",
      a: "aminatou",
      body: bi(
        "Proposez aussi un tarif réduit pour les abonnements de trois mois : cela sécurise votre trésorerie.",
        "Also offer a discounted rate for three-month subscriptions: it secures your cash flow.",
      ),
      d: 5,
    },
    {
      k: "cv-1",
      q: "cv",
      a: "christelle",
      body: bi(
        "En général la photo n'est pas obligatoire. Si vous en mettez une, choisissez une photo sobre et récente. Le plus important reste le contenu et la clarté.",
        "In general a photo is not mandatory. If you include one, choose a simple, recent photo. What matters most is the content and clarity.",
      ),
      d: 3,
    },
    {
      k: "first-1",
      q: "first-job",
      a: "fabrice",
      body: bi(
        "Publiez deux ou trois petits projets utiles (site pour un commerce local, application de gestion simple), avec le code sur GitHub et une courte description des résultats.",
        "Publish two or three small useful projects (a website for a local shop, a simple management app), with the code on GitHub and a short description of the results.",
      ),
      d: 1,
    },
  ].map((x) => ({
    id: A(x.k),
    question_id: Q(x.q),
    author_id: id[x.a],
    body: x.body,
    created_at: ago(x.d),
  })),
);
{
  const { error } = await admin
    .from("questions")
    .update({ accepted_answer_id: A("price-1") })
    .eq("id", Q("price"));
  if (error) throw new Error(`questions accept: ${error.message}`);
}
await up(
  "mentor_profiles",
  [
    {
      user_id: id.didier,
      headline:
        "Mentor en création d'entreprise et gestion / Business Creation and Management Mentor",
      bio: bi(
        "Je vous aide à valider votre idée, construire un budget réaliste et préparer vos premières ventes. Séances de 30 à 60 minutes, en français ou en anglais.",
        "I help you validate your idea, build a realistic budget and prepare your first sales. 30 to 60-minute sessions, in French or English.",
      ),
      expertise: [
        "Création d'entreprise",
        "Plan d'affaires",
        "Trésorerie",
        "Tarification",
      ],
      languages: ["fr", "en"],
      active: true,
    },
    {
      user_id: id.fabrice,
      headline: "Mentor carrière numérique / Digital Career Mentor",
      bio: bi(
        "Je guide les débutants vers leur premier emploi dans le numérique : CV, portfolio, préparation aux entretiens.",
        "I guide beginners towards their first job in tech: CV, portfolio, interview preparation.",
      ),
      expertise: [
        "Développement web",
        "Marketing digital",
        "Portfolio",
        "Entretiens",
      ],
      languages: ["fr"],
      active: true,
    },
  ],
  "user_id",
);
await up("mentorship_sessions", [
  {
    id: uid("session:1"),
    mentor_id: id.didier,
    mentee_id: id.aminatou,
    starts_at: ahead(4, 10),
    minutes: 45,
    topic:
      "Préparer mon entretien et négocier mon salaire / Preparing my interview and negotiating my salary",
    status: "confirmed",
    responded_at: ago(1),
  },
  {
    id: uid("session:2"),
    mentor_id: id.didier,
    mentee_id: id.estelle,
    starts_at: ahead(7, 15),
    minutes: 60,
    topic:
      "Revoir la tarification de FreshBox Douala / Reviewing FreshBox Douala's pricing",
    status: "requested",
  },
  {
    id: uid("session:3"),
    mentor_id: id.fabrice,
    mentee_id: id.brice,
    starts_at: ago(10),
    minutes: 30,
    topic:
      "Construire un portfolio de développeur junior / Building a junior developer portfolio",
    status: "completed",
    responded_at: ago(12),
  },
]);

// -------------------------------------------------------------------- gigs
const L = (k) => uid(`gig:${k}`);
await up(
  "gig_listings",
  [
    {
      k: "elec",
      w: "samuel",
      title:
        "Installation électrique et dépannage à domicile / Home Electrical Installation and Repairs",
      description: bi(
        "Câblage de maisons, remplacement de tableaux, dépannage et petites installations solaires à Buea et Limbe. Devis gratuit, matériel de qualité, intervention sous 48 h.",
        "House wiring, panel replacement, repairs and small solar installations in Buea and Limbe. Free quote, quality equipment, response within 48 hours.",
      ),
      category: "electrical",
      city: "Buea",
      price: 25000,
    },
    {
      k: "logo",
      w: "patricia",
      title:
        "Création de logo et identité visuelle pour petite entreprise / Logo and Visual Identity Design for Small Businesses",
      description: bi(
        "Logo, carte de visite et modèles de publications pour réseaux sociaux. Trois propositions et deux séries de retouches incluses. Livraison en 5 à 7 jours.",
        "Logo, business card and social media post templates. Three concepts and two rounds of revisions included. Delivery in 5 to 7 days.",
      ),
      category: "design",
      city: "Bafoussam",
      price: 30000,
    },
    {
      k: "web",
      w: "brice",
      title:
        "Site vitrine responsive pour votre commerce / Responsive Showcase Website for Your Shop",
      description: bi(
        "Site de présentation en une page avec photos, horaires, carte et bouton WhatsApp. Optimisé pour mobile et léger pour les connexions lentes.",
        "One-page presentation site with photos, opening hours, map and WhatsApp button. Mobile-optimised and lightweight for slow connections.",
      ),
      category: "software",
      city: "Yaoundé",
      price: 90000,
    },
    {
      k: "tutor",
      w: "fabrice",
      title:
        "Cours particuliers d'Excel et de bureautique / Private Excel and Office Software Lessons",
      description: bi(
        "Séances individuelles ou en petit groupe, en présentiel à Douala ou en ligne. Programme adapté à votre métier : comptabilité, stocks, rapports.",
        "One-to-one or small-group sessions, in person in Douala or online. Programme tailored to your job: accounting, stock, reports.",
      ),
      category: "tutoring",
      city: "Douala",
      price: 10000,
    },
    {
      k: "write",
      w: "aminatou",
      title:
        "Rédaction de publications et calendrier éditorial / Post Writing and Editorial Calendar",
      description: bi(
        "Un mois de publications pour vos réseaux sociaux : idées, textes en français et visuels Canva prêts à publier.",
        "One month of posts for your social media: ideas, copy in French and English, and ready-to-publish Canva visuals.",
      ),
      category: "writing",
      city: "Douala",
      price: 45000,
    },
  ].map((g) => ({
    id: L(g.k),
    worker_id: id[g.w],
    title: g.title,
    description: g.description,
    category: g.category,
    city: g.city,
    base_price_minor: g.price,
    currency: "XAF",
    status: "active",
  })),
);
await up("gig_quotes", [
  {
    id: uid("quote:1"),
    listing_id: L("elec"),
    client_id: id.estelle,
    worker_id: id.samuel,
    brief:
      "Je dois installer l'électricité d'un petit local de stockage de 20 m² à Douala. Pouvez-vous intervenir et me donner un devis ?",
    status: "requested",
    currency: "XAF",
  },
  {
    id: uid("quote:2"),
    listing_id: L("logo"),
    client_id: id.estelle,
    worker_id: id.patricia,
    brief:
      "Je cherche un logo et une carte de visite pour FreshBox Douala, style simple et frais, couleurs vert et orange.",
    status: "quoted",
    total_minor: 40000,
    currency: "XAF",
    delivery_days: 7,
    note: "Trois propositions de logo, deux retouches et la carte de visite incluses.",
    quoted_at: ago(1),
  },
]);

// --------------------------------------------------------------------- hub
await up(
  "hub_resources",
  [
    {
      id: uid("hub:plan"),
      slug: "demo-business-plan-simple",
      kind: "guide",
      tags: ["plan", "demarrage"],
      title: {
        fr: "Rédiger un plan d'affaires simple en une page",
        en: "Writing a simple one-page business plan",
      },
      summary: {
        fr: "Un modèle court pour clarifier votre idée, vos clients et vos chiffres.",
        en: "A short template to clarify your idea, customers and numbers.",
      },
      body: {
        fr: "1. Le problème : décrivez en deux phrases la difficulté que rencontrent vos clients.\n2. Votre solution : ce que vous vendez et pourquoi c'est meilleur ou différent.\n3. Vos clients : qui sont-ils, où les trouver, combien sont-ils ?\n4. Vos ventes : prix, canaux (WhatsApp, marché, boutique), objectif mensuel.\n5. Vos coûts : fixes et variables, et le seuil de rentabilité.\n6. Vos besoins : investissement de départ, ressources et aide recherchée.\n7. Prochaines étapes : trois actions pour les 30 prochains jours.\n\nRelisez votre plan avec un mentor avant de le montrer à un partenaire.",
        en: "1. The problem: describe in two sentences the difficulty your customers face.\n2. Your solution: what you sell and why it is better or different.\n3. Your customers: who they are, where to find them, how many there are.\n4. Your sales: price, channels (WhatsApp, market, shop), monthly target.\n5. Your costs: fixed and variable, and the break-even point.\n6. Your needs: starting investment, resources and help you are looking for.\n7. Next steps: three actions for the next 30 days.\n\nReview your plan with a mentor before showing it to a partner.",
      },
    },
    {
      id: uid("hub:pricing"),
      slug: "demo-fixer-ses-prix",
      kind: "guide",
      tags: ["prix", "gestion"],
      title: {
        fr: "Comment fixer ses prix sans perdre d'argent",
        en: "How to set your prices without losing money",
      },
      summary: {
        fr: "Calculez votre coût de revient, votre marge et un prix compétitif.",
        en: "Work out your cost price, margin and a competitive price.",
      },
      body: {
        fr: "Étape 1 : listez tous les coûts d'une unité vendue (matières, emballage, transport, perte moyenne).\nÉtape 2 : répartissez vos coûts fixes mensuels sur le nombre d'unités que vous vendez réellement.\nÉtape 3 : ajoutez la marge dont vous avez besoin pour vous payer et réinvestir.\nÉtape 4 : comparez avec le marché ; si vous êtes plus cher, expliquez la valeur ajoutée (qualité, délai, service).\nÉtape 5 : testez pendant un mois, mesurez et ajustez.",
        en: "Step 1: list every cost of one unit sold (materials, packaging, transport, average loss).\nStep 2: spread your monthly fixed costs over the number of units you actually sell.\nStep 3: add the margin you need to pay yourself and reinvest.\nStep 4: compare with the market; if you are more expensive, explain the added value (quality, speed, service).\nStep 5: test for a month, measure and adjust.",
      },
    },
    {
      id: uid("hub:cash"),
      slug: "demo-suivre-sa-tresorerie",
      kind: "guide",
      tags: ["tresorerie", "finance"],
      title: {
        fr: "Suivre sa trésorerie chaque semaine",
        en: "Tracking your cash flow every week",
      },
      summary: {
        fr: "Une routine de dix minutes pour éviter les mauvaises surprises.",
        en: "A ten-minute routine to avoid nasty surprises.",
      },
      body: {
        fr: "Chaque semaine, notez : l'argent disponible en caisse, sur le compte et en Mobile Money ; les encaissements attendus ; les paiements à faire.\nCalculez la trésorerie prévue à quatre semaines. Si elle devient négative, agissez tôt : relancez les clients, reportez un achat, négociez un délai avec un fournisseur.\nSéparez toujours l'argent de l'entreprise de l'argent personnel et conservez un petit fonds de sécurité équivalent à un mois de dépenses.",
        en: "Each week, write down: money on hand, in the bank and in Mobile Money; expected payments in; payments due out.\nCalculate your forecast cash for four weeks ahead. If it turns negative, act early: chase customers, delay a purchase, negotiate terms with a supplier.\nAlways keep business and personal money separate and build a small safety fund equal to one month of expenses.",
      },
    },
  ].map((r) => ({ ...r, published: true, created_by: id.didier })),
);
await up("startups", [
  {
    id: uid("startup:freshbox"),
    owner_id: id.estelle,
    slug: "demo-freshbox-douala",
    name: "FreshBox Douala",
    tagline:
      "Paniers de fruits et légumes frais livrés chez vous / Fresh fruit and vegetable baskets delivered to your door",
    description: bi(
      "FreshBox Douala achète directement auprès de producteurs de l'Ouest et livre des paniers hebdomadaires aux familles de Douala. Objectif : réduire les intermédiaires et garantir des produits frais à prix juste.",
      "FreshBox Douala buys directly from producers in the West region and delivers weekly baskets to families in Douala. Goal: cut out middlemen and guarantee fresh produce at a fair price.",
    ),
    stage: "launched",
    sector: "Agroalimentaire",
    city: "Douala",
    looking_for: ["customers", "mentor"],
    status: "published",
  },
  {
    id: uid("startup:tutomboa"),
    owner_id: id.brice,
    slug: "demo-tutomboa",
    name: "TutoMboa",
    tagline:
      "Cours particuliers en ligne pour les élèves du secondaire / Online tutoring for secondary school students",
    description: bi(
      "TutoMboa met en relation des élèves et des étudiants tuteurs pour des séances de révision à distance, avec paiement par Mobile Money prévu dans une prochaine version.",
      "TutoMboa connects pupils with student tutors for remote revision sessions, with Mobile Money payment planned for a future release.",
    ),
    stage: "mvp",
    sector: "Éducation",
    city: "Yaoundé",
    looking_for: ["cofounder", "mentor"],
    status: "published",
  },
]);
await up(
  "cofounder_profiles",
  [
    {
      user_id: id.patricia,
      headline:
        "Comptable et designer, je cherche un projet à rejoindre / Accountant and designer looking for a project to join",
      bio: bi(
        "Je peux gérer la comptabilité, la facturation et l'identité visuelle d'une jeune entreprise. Disponible le soir et le week-end.",
        "I can handle the accounting, invoicing and visual identity of a young company. Available evenings and weekends.",
      ),
      skills: ["Comptabilité", "Design graphique", "Excel"],
      sector: "Services aux entreprises",
      commitment: "part_time",
      active: true,
    },
  ],
  "user_id",
);
await up("intros", [
  {
    id: uid("intro:1"),
    kind: "cofounder",
    from_user: id.brice,
    to_user: id.patricia,
    startup_id: uid("startup:tutomboa"),
    message:
      "Bonjour Patricia, TutoMboa cherche une personne pour gérer les finances et le design. Seriez-vous intéressée par un échange cette semaine ?",
    status: "pending",
  },
]);

// ---------------------------------------------------------------- messaging
const C1 = uid("conv:direct-aminatou-didier"),
  C2 = uid("conv:application-kamer");
await up("conversations", [
  { id: C1, kind: "direct", created_by: id.aminatou, last_message_at: ago(1) },
  {
    id: C2,
    kind: "application",
    application_id: appId("aminatou", "community-manager"),
    created_by: id.christelle,
    last_message_at: ago(0, 5),
  },
]);
await up(
  "conversation_members",
  [
    [C1, "aminatou"],
    [C1, "didier"],
    [C2, "aminatou"],
    [C2, "christelle"],
  ].map(([c, u]) => ({
    conversation_id: c,
    user_id: id[u],
    last_read_at: ago(3),
  })),
  "conversation_id,user_id",
);
await up(
  "messages",
  [
    [
      C1,
      "aminatou",
      "Bonjour Monsieur Fotso, merci d'avoir accepté ma demande. J'ai un entretien la semaine prochaine et je voudrais préparer la question du salaire.",
      2,
      4,
    ],
    [
      C1,
      "didier",
      "Bonjour Aminatou, avec plaisir. Cherchez d'abord la fourchette habituelle pour ce poste à Douala, puis donnez une fourchette plutôt qu'un chiffre unique.",
      2,
      2,
    ],
    [
      C1,
      "aminatou",
      "Merci, c'est très clair. Puis-je réserver une séance de 45 minutes pour répéter l'entretien ?",
      1,
      6,
    ],
    [
      C1,
      "didier",
      "Je vous ai envoyé une proposition de séance. À bientôt !",
      1,
      0,
    ],
    [
      C2,
      "christelle",
      "Bonjour Aminatou, nous avons bien reçu votre candidature de Community Manager et souhaitons vous rencontrer en entretien vidéo.",
      1,
      8,
    ],
    [
      C2,
      "aminatou",
      "Bonjour Madame Mbarga, merci beaucoup ! Je suis disponible à l'heure proposée.",
      0,
      5,
    ],
  ].map(([c, u, body, d, h], i) => ({
    id: uid(`msg:${i}`),
    conversation_id: c,
    sender_id: id[u],
    body,
    created_at: ago(d, h),
  })),
);

// ------------------------------------------------------------ notifications
// email/push marked 'skipped' so the delivery workers never try to send anything for demo rows.
const N = (u, i, kind, fr, en, bodyFr, bodyEn, link, d, read) => ({
  id: uid(`notif:${u}:${i}`),
  user_id: id[u],
  kind,
  title: { fr, en },
  body: { fr: bodyFr, en: bodyEn },
  link,
  category: kind.startsWith("application.")
    ? "applications"
    : kind.startsWith("interview.")
      ? "interviews"
      : kind.startsWith("job.")
        ? "jobs"
        : kind.startsWith("message.")
          ? "messages"
          : "account",
  in_app: true,
  email_state: "skipped",
  push_state: "skipped",
  read_at: read ? ago(d - 0.5) : null,
  created_at: ago(d),
});
await up("notifications", [
  N(
    "aminatou",
    0,
    "interview.scheduled",
    "Entretien programmé",
    "Interview scheduled",
    "Kamer Digital Solutions vous invite à un entretien vidéo pour le poste de Community Manager.",
    "Kamer Digital Solutions invites you to a video interview for Community Manager.",
    "/applications",
    1,
    false,
  ),
  N(
    "aminatou",
    1,
    "application.status",
    "Candidature en cours d'examen",
    "Application under review",
    "Votre candidature au poste de Community Manager passe à l'étape suivante.",
    "Your Community Manager application moved to the next stage.",
    "/applications",
    4,
    true,
  ),
  N(
    "aminatou",
    2,
    "message.new",
    "Nouveau message",
    "New message",
    "Didier Fotso vous a répondu.",
    "Didier Fotso replied to you.",
    "/messages",
    1,
    false,
  ),
  N(
    "brice",
    0,
    "application.status",
    "Candidature en présélection",
    "Application shortlisted",
    "Votre candidature de développeur web junior est en présélection.",
    "Your junior web developer application is being screened.",
    "/applications",
    3,
    false,
  ),
  N(
    "patricia",
    0,
    "application.status",
    "Offre reçue",
    "Offer received",
    "Félicitations ! Kamer Digital Solutions vous fait une offre pour le poste de comptable junior.",
    "Congratulations! Kamer Digital Solutions made you an offer for Junior Accountant.",
    "/applications",
    1,
    false,
  ),
  N(
    "patricia",
    1,
    "application.status",
    "Candidature non retenue",
    "Application not selected",
    "Votre candidature de designer graphique n'a pas été retenue cette fois.",
    "Your graphic designer application was not selected this time.",
    "/applications",
    3,
    true,
  ),
  N(
    "christelle",
    0,
    "application.new",
    "Nouvelle candidature",
    "New application",
    "Un(e) nouveau candidat a postulé pour le poste de Développeur web junior.",
    "A new candidate applied for Junior Web Developer.",
    "/org/demo-kamer-digital/jobs",
    5,
    true,
  ),
  N(
    "christelle",
    1,
    "application.new",
    "Nouvelle candidature",
    "New application",
    "Samuel Ekane a postulé pour le programme d'apprentissage solaire.",
    "Samuel Ekane applied to the solar apprenticeship.",
    "/org/demo-kamer-digital/jobs",
    2,
    false,
  ),
  N(
    "didier",
    0,
    "mentor.request",
    "Nouvelle demande de mentorat",
    "New mentoring request",
    "Estelle Nkodo souhaite réserver une séance de 60 minutes.",
    "Estelle Nkodo would like to book a 60-minute session.",
    "/network/mentors",
    1,
    false,
  ),
  N(
    "samuel",
    0,
    "job.alert",
    "Offre qui peut vous intéresser",
    "A job you may like",
    "Un programme d'apprentissage solaire est ouvert à Buea.",
    "A solar apprenticeship is open in Buea.",
    "/jobs",
    2,
    false,
  ),
]);

// ------------------------------------------------------------------ report
console.log("\nDemo seed complete. Rows upserted per table:");
for (const [t, n] of Object.entries(counts).sort())
  console.log(`  ${t.padEnd(24)} ${n}`);
if (missing.size)
  console.warn(
    `\nSkills not found in the taxonomy (links skipped): ${[...missing].join(", ")}`,
  );
console.log(
  `\nDemo users: demo+<name>${DEMO_DOMAIN} (${Object.keys(U).join(", ")}); ${password ? "password = DEMO_PASSWORD" : "no password set (set DEMO_PASSWORD and re-run to sign in)"}.`,
);
