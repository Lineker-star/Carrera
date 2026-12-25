import "server-only";

/**
 * What Carreraa AI knows about Carreraa itself: the vision, every feature, and how to use them.
 * One source for two uses: it is placed in the model's instructions, and it answers common questions
 * directly (with the same links) when no AI provider is configured or a visitor's free questions run out.
 * Keep this in step with the product; it is the only "knowledge" the model is allowed to present as fact.
 */
export type Topic = {
  id: string;
  keys: { en: string[]; fr: string[] };
  en: string;
  fr: string;
  links: { href: string; en: string; fr: string }[];
};

export const VISION = {
  en: "Carreraa is Africa's career operating system, built first for Cameroon in French and English. The loop is Learn, Prove, Work, Grow: people learn skills on their phones, prove them with signed credentials anyone can verify, get real jobs and clients, then grow into bigger roles or their own business. It is meant to be a local LinkedIn for your community: your profile, your network, local jobs and trusted training, light on mobile data.",
  fr: "Carreraa est le système d'exploitation de la carrière en Afrique, conçu d'abord pour le Cameroun en français et en anglais. La boucle : Apprendre, Prouver, Travailler, Grandir. On apprend des compétences sur son téléphone, on les prouve avec des certificats signés que tout le monde peut vérifier, on trouve de vrais emplois et clients, puis on évolue vers de plus grands postes ou son propre projet. L'idée : un LinkedIn local pour votre communauté, avec votre profil, votre réseau, des emplois locaux et des formations de confiance, économe en données mobiles.",
};

export const TOPICS: Topic[] = [
  {
    id: "start",
    keys: {
      en: [
        "start",
        "begin",
        "sign up",
        "signup",
        "register",
        "account",
        "create",
        "join",
        "login",
        "log in",
        "sign in",
        "code",
        "password",
        "google",
      ],
      fr: [
        "commencer",
        "inscription",
        "inscrire",
        "creer",
        "compte",
        "connexion",
        "connecter",
        "code",
        "mot de passe",
        "google",
        "rejoindre",
      ],
    },
    en: "Getting started is quick. Open Sign in, enter your email and we send you a 6-digit code (that code is your second factor, there is no password to remember). You can also continue with Google or use your phone number. The first time, you answer a few questions (language, city, goals, skills) and your profile is created. Then you can be coached, take courses, apply to jobs and build your network.",
    fr: "Pour commencer, ouvrez Connexion, saisissez votre e-mail et nous vous envoyons un code à 6 chiffres (ce code est votre double authentification, aucun mot de passe à retenir). Vous pouvez aussi continuer avec Google ou utiliser votre numéro de téléphone. La première fois, quelques questions (langue, ville, objectifs, compétences) créent votre profil. Ensuite vous pouvez être coaché, suivre des cours, postuler et développer votre réseau.",
    links: [
      {
        href: "/sign-in",
        en: "Sign in or create an account",
        fr: "Se connecter ou créer un compte",
      },
    ],
  },
  {
    id: "passport",
    keys: {
      en: [
        "passport",
        "profile",
        "cv",
        "resume",
        "skills",
        "credential",
        "certificate",
        "verify",
        "proof",
        "badge",
        "portfolio",
      ],
      fr: [
        "passeport",
        "profil",
        "cv",
        "competence",
        "certificat",
        "verifier",
        "preuve",
        "badge",
        "portfolio",
        "attestation",
      ],
    },
    en: "Your Skill Passport is your profile and proof in one place: skills, experience, education, portfolio, recommendations and signed certificates. Every certificate has a public link and QR code so an employer can verify it in seconds. You control what is public, and you can browse other profiles privately. You can also add certificates earned on ACADEXXA.",
    fr: "Votre Passeport de compétences réunit votre profil et vos preuves : compétences, expériences, formations, portfolio, recommandations et certificats signés. Chaque certificat a un lien public et un QR code pour qu'un employeur le vérifie en quelques secondes. Vous décidez de ce qui est public et vous pouvez consulter d'autres profils en privé. Vous pouvez aussi ajouter des certificats obtenus sur ACADEXXA.",
    links: [
      {
        href: "/passport",
        en: "Open my Skill Passport",
        fr: "Ouvrir mon Passeport",
      },
    ],
  },
  {
    id: "courses",
    keys: {
      en: [
        "course",
        "courses",
        "learn",
        "training",
        "study",
        "lesson",
        "class",
        "acadexxa",
        "certificate",
        "cohort",
        "teach",
        "instructor",
      ],
      fr: [
        "cours",
        "formation",
        "apprendre",
        "etudier",
        "lecon",
        "acadexxa",
        "certificat",
        "cohorte",
        "enseigner",
        "formateur",
      ],
    },
    en: "Learn with affordable courses in French and English, designed for phones with lite mode and downloads for low-data days. Finishing a course gives a signed certificate that goes into your Passport. Courses come from Carreraa instructors and from our partner ACADEXXA. Instructors and training centres can publish courses and run cohorts from the Studio.",
    fr: "Apprenez avec des cours abordables en français et en anglais, pensés pour le téléphone avec mode léger et téléchargements. Terminer un cours donne un certificat signé ajouté à votre Passeport. Les cours viennent des formateurs Carreraa et de notre partenaire ACADEXXA. Formateurs et centres de formation publient des cours et animent des cohortes depuis le Studio.",
    links: [
      { href: "/courses", en: "Browse courses", fr: "Voir les cours" },
      { href: "/learn", en: "My learning", fr: "Mes cours" },
    ],
  },
  {
    id: "jobs",
    keys: {
      en: [
        "job",
        "jobs",
        "work",
        "employment",
        "hire",
        "hiring",
        "apply",
        "application",
        "internship",
        "vacancy",
        "opening",
        "onevillage",
        "one village",
        "salary",
        "salaries",
        "pay",
        "interview",
      ],
      fr: [
        "emploi",
        "emplois",
        "travail",
        "offre",
        "postuler",
        "candidature",
        "stage",
        "recrutement",
        "onevillage",
        "one village",
        "salaire",
        "salaires",
        "entretien",
      ],
    },
    en: "Find real jobs and internships from verified employers, plus listings from our partner One Village. You see how well your verified skills match before you apply, then apply in one tap and track every step (screening, interview, offer). Save searches to get alerts. Salary ranges by role are shown when there is enough data. Legitimate employers never charge candidates: report any job that asks you to pay.",
    fr: "Trouvez de vrais emplois et stages auprès d'employeurs vérifiés, ainsi que des offres de notre partenaire One Village. Vous voyez la compatibilité de vos compétences avant de postuler, puis vous postulez en un geste et suivez chaque étape (présélection, entretien, offre). Enregistrez des recherches pour recevoir des alertes. Les fourchettes de salaires par métier s'affichent quand les données suffisent. Un employeur sérieux ne fait jamais payer les candidats : signalez toute offre qui demande de l'argent.",
    links: [
      { href: "/openings", en: "See open jobs", fr: "Voir les offres" },
      { href: "/applications", en: "My applications", fr: "Mes candidatures" },
      { href: "/salaries", en: "Salary insights", fr: "Salaires" },
    ],
  },
  {
    id: "network",
    keys: {
      en: [
        "network",
        "connect",
        "connection",
        "follow",
        "post",
        "feed",
        "group",
        "event",
        "mentor",
        "mentorship",
        "message",
        "chat",
        "linkedin",
        "community",
        "recommendation",
      ],
      fr: [
        "reseau",
        "relation",
        "connecter",
        "suivre",
        "publication",
        "fil",
        "groupe",
        "evenement",
        "mentor",
        "mentorat",
        "message",
        "linkedin",
        "communaute",
        "recommandation",
      ],
    },
    en: "Carreraa works like a local LinkedIn for your community. Connect with people, follow others, post in your feed and react, join groups and events, message people directly, ask for or write recommendations, find mentors and see who viewed your profile (you can browse privately too). People you may know are suggested from your city and skills.",
    fr: "Carreraa fonctionne comme un LinkedIn local pour votre communauté. Créez des relations, suivez d'autres personnes, publiez dans votre fil et réagissez, rejoignez des groupes et événements, écrivez-vous en message, demandez ou rédigez des recommandations, trouvez des mentors et voyez qui a consulté votre profil (vous pouvez aussi naviguer en privé). Des personnes à connaître vous sont suggérées selon votre ville et vos compétences.",
    links: [
      { href: "/network", en: "Open my network", fr: "Ouvrir mon réseau" },
      { href: "/messages", en: "Messages", fr: "Messages" },
    ],
  },
  {
    id: "coach",
    keys: {
      en: [
        "coach",
        "coaching",
        "advice",
        "guidance",
        "career",
        "orientation",
        "path",
        "choose",
        "future",
        "what should",
        "direction",
        "mentor",
        "assistant",
        "ai",
      ],
      fr: [
        "coach",
        "coaching",
        "conseil",
        "orientation",
        "carriere",
        "parcours",
        "choisir",
        "avenir",
        "metier",
        "direction",
        "assistant",
        "ia",
      ],
    },
    en: "Carreraa AI is your career guide. Tell it where you are (studies, work, interests, city) and what you want (a job, a skill, a change, a business) and it suggests realistic paths, the skills to build, courses to take and jobs to try. Signed-in members also get a goal-based career guide, a CV review, a cover-letter helper, interview practice and skill-gap learning paths.",
    fr: "Carreraa AI est votre guide de carrière. Dites où vous en êtes (études, travail, centres d'intérêt, ville) et ce que vous voulez (un emploi, une compétence, un changement, un projet) : il propose des parcours réalistes, les compétences à développer, des cours et des emplois à essayer. Les membres connectés ont aussi un guide par objectif, une analyse de CV, une aide à la lettre de motivation, de l'entraînement aux entretiens et des parcours pour combler leurs lacunes.",
    links: [
      {
        href: "/assistant",
        en: "Open my career guide",
        fr: "Ouvrir mon guide de carrière",
      },
    ],
  },
  {
    id: "gigs",
    keys: {
      en: [
        "gig",
        "gigs",
        "freelance",
        "freelancer",
        "client",
        "service",
        "services",
        "quote",
        "earn",
        "side",
        "prestation",
      ],
      fr: [
        "gig",
        "prestation",
        "prestations",
        "freelance",
        "client",
        "service",
        "devis",
        "gagner",
        "mission",
      ],
    },
    en: "Offer your services or find someone to do a task. Post a gig, receive quotes, agree on milestones and pay securely; both sides can leave reviews. It is a way to earn from your skills while you look for a full-time role.",
    fr: "Proposez vos services ou trouvez quelqu'un pour une tâche. Publiez une prestation, recevez des devis, convenez d'étapes et payez en sécurité ; chacun peut laisser un avis. C'est une façon de gagner de l'argent avec vos compétences en attendant un poste à plein temps.",
    links: [{ href: "/gigs", en: "Browse gigs", fr: "Voir les prestations" }],
  },
  {
    id: "business",
    keys: {
      en: [
        "business",
        "startup",
        "entrepreneur",
        "entrepreneurship",
        "funding",
        "investor",
        "cofounder",
        "co-founder",
        "grant",
        "grow",
        "company",
      ],
      fr: [
        "entreprise",
        "startup",
        "entrepreneur",
        "entrepreneuriat",
        "financement",
        "investisseur",
        "cofondateur",
        "subvention",
        "creer",
        "projet",
      ],
    },
    en: "The Entrepreneur Hub helps you start and grow a business: resources and guides, funding opportunities, a startup directory, co-founder matching, investor profiles and warm introductions.",
    fr: "Le Hub entrepreneur vous aide à lancer et développer une entreprise : ressources et guides, opportunités de financement, annuaire de startups, recherche de cofondateurs, profils d'investisseurs et mises en relation.",
    links: [
      {
        href: "/hub",
        en: "Open the Entrepreneur Hub",
        fr: "Ouvrir le Hub entrepreneur",
      },
    ],
  },
  {
    id: "employers",
    keys: {
      en: [
        "employer",
        "recruit",
        "recruiter",
        "company",
        "post a job",
        "talent",
        "verified",
        "organization",
        "organisation",
        "school",
        "university",
        "institution",
      ],
      fr: [
        "employeur",
        "recruteur",
        "entreprise",
        "publier une offre",
        "talent",
        "verifie",
        "organisation",
        "ecole",
        "universite",
        "institution",
      ],
    },
    en: "Employers create an organisation, get verified, then post jobs and manage applicants in a pipeline from first look to hire. They can search talent who opted in, with proof behind every skill. Schools and training centres publish courses and issue signed certificates. Company pages show open roles.",
    fr: "Les employeurs créent une organisation, la font vérifier, puis publient des offres et gèrent les candidats dans un pipeline, du premier regard à l'embauche. Ils peuvent chercher des talents qui l'ont accepté, avec une preuve derrière chaque compétence. Écoles et centres de formation publient des cours et délivrent des certificats signés. Les pages entreprise montrent les postes ouverts.",
    links: [
      { href: "/#employers", en: "For employers", fr: "Pour les employeurs" },
      {
        href: "/companies",
        en: "Companies hiring",
        fr: "Entreprises qui recrutent",
      },
    ],
  },
  {
    id: "pricing",
    keys: {
      en: [
        "price",
        "pricing",
        "cost",
        "free",
        "pay",
        "payment",
        "plus",
        "subscription",
        "mobile money",
        "momo",
        "orange money",
        "mtn",
      ],
      fr: [
        "prix",
        "tarif",
        "cout",
        "gratuit",
        "payer",
        "paiement",
        "plus",
        "abonnement",
        "mobile money",
        "momo",
        "orange money",
        "mtn",
      ],
    },
    en: "Creating an account, your Passport, the network, job search and the career guide are free. Some courses are paid, and Carreraa Plus adds extras. Payment is by Mobile Money (MTN MoMo, Orange Money) or card. You never pay to apply for a job.",
    fr: "Créer un compte, votre Passeport, le réseau, la recherche d'emploi et le guide de carrière sont gratuits. Certains cours sont payants et Carreraa Plus ajoute des avantages. Le paiement se fait par Mobile Money (MTN MoMo, Orange Money) ou par carte. Vous ne payez jamais pour postuler à un emploi.",
    links: [{ href: "/plus", en: "Carreraa Plus", fr: "Carreraa Plus" }],
  },
  {
    id: "safety",
    keys: {
      en: [
        "safe",
        "safety",
        "scam",
        "fraud",
        "fake",
        "trust",
        "privacy",
        "data",
        "delete",
        "report",
        "secure",
        "security",
      ],
      fr: [
        "securite",
        "arnaque",
        "fraude",
        "faux",
        "confiance",
        "confidentialite",
        "donnees",
        "supprimer",
        "signaler",
        "sur",
      ],
    },
    en: "Employers are verified and job posts are moderated; you can report anything suspicious. Legitimate employers never charge candidates. You control your privacy: choose what is public, browse privately, export or delete your data from Settings. Never share codes or passwords with anyone.",
    fr: "Les employeurs sont vérifiés et les offres modérées ; vous pouvez signaler tout ce qui paraît suspect. Un employeur sérieux ne fait jamais payer les candidats. Vous contrôlez votre confidentialité : choisissez ce qui est public, naviguez en privé, exportez ou supprimez vos données dans les Paramètres. Ne partagez jamais vos codes ni mots de passe.",
    links: [
      {
        href: "/legal/privacy",
        en: "Privacy policy",
        fr: "Politique de confidentialité",
      },
      { href: "/settings", en: "Settings", fr: "Paramètres" },
    ],
  },
  {
    id: "mobile",
    keys: {
      en: [
        "app",
        "android",
        "ios",
        "iphone",
        "install",
        "offline",
        "data",
        "mobile",
        "whatsapp",
        "sms",
        "ussd",
        "low data",
        "lite",
        "language",
        "french",
        "english",
      ],
      fr: [
        "application",
        "android",
        "ios",
        "iphone",
        "installer",
        "hors ligne",
        "donnees",
        "mobile",
        "whatsapp",
        "sms",
        "ussd",
        "leger",
        "langue",
        "francais",
        "anglais",
      ],
    },
    en: "Carreraa works in your phone's browser and can be installed like an app. It is light on data (lite mode, downloadable lessons), available in French and English, and sends notifications by email, SMS or WhatsApp if you choose.",
    fr: "Carreraa fonctionne dans le navigateur de votre téléphone et s'installe comme une application. Il est économe en données (mode léger, leçons téléchargeables), disponible en français et en anglais, et envoie des notifications par e-mail, SMS ou WhatsApp si vous le souhaitez.",
    links: [{ href: "/#how", en: "How it works", fr: "Comment ça marche" }],
  },
  {
    id: "partners",
    keys: {
      en: ["acadexxa", "one village", "onevillage", "partner", "partners"],
      fr: [
        "acadexxa",
        "one village",
        "onevillage",
        "partenaire",
        "partenaires",
      ],
    },
    en: "Carreraa works with partners. ACADEXXA provides courses and certificates: we suggest relevant ACADEXXA courses next to jobs and your goals, and you can add your ACADEXXA certificates to your Passport. One Village provides jobs and services opportunities that appear in our job search. Each link opens the partner's own site.",
    fr: "Carreraa travaille avec des partenaires. ACADEXXA propose des cours et certificats : nous suggérons ses cours pertinents à côté des offres et de vos objectifs, et vous pouvez ajouter vos certificats ACADEXXA à votre Passeport. One Village propose des emplois et des opportunités de services visibles dans notre recherche d'emploi. Chaque lien ouvre le site du partenaire.",
    links: [{ href: "/courses", en: "Browse courses", fr: "Voir les cours" }],
  },
];

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9\s'-]/g, " ");

/** Best matching topics for a question (no AI needed). Empty when nothing matches. */
export function matchTopics(
  question: string,
  locale: "en" | "fr",
  max = 2,
): Topic[] {
  const q = ` ${norm(question)} `;
  const scored = TOPICS.map((t) => {
    let score = 0;
    for (const k of [...t.keys.en, ...t.keys.fr]) {
      const nk = norm(k);
      if (q.includes(` ${nk} `) || (nk.length > 4 && q.includes(nk)))
        score += nk.includes(" ") ? 3 : 2;
    }
    return { t, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  void locale;
  return scored.slice(0, max).map((x) => x.t);
}

/** The whole knowledge base as plain text for the model's instructions. */
export function knowledgeText(locale: "en" | "fr"): string {
  return [
    `VISION: ${VISION[locale]}`,
    ...TOPICS.map(
      (t) =>
        `[${t.id}] ${t[locale]} Links: ${t.links.map((l) => `${l[locale]} -> ${l.href}`).join("; ")}`,
    ),
  ].join("\n");
}

/** Career orientation by interest, used when no AI model is available. Realistic local paths, no promises. */
export const INTERESTS: {
  id: string;
  keys: { en: string[]; fr: string[] };
  label: { en: string; fr: string };
  en: string;
  fr: string;
  q: { en: string; fr: string };
}[] = [
  {
    id: "tech",
    keys: {
      en: [
        "technology",
        "tech",
        "computer",
        "coding",
        "code",
        "programming",
        "developer",
        "software",
        "data",
        "web",
        "digital",
      ],
      fr: [
        "technologie",
        "informatique",
        "ordinateur",
        "programmation",
        "developpeur",
        "logiciel",
        "donnees",
        "web",
        "numerique",
      ],
    },
    label: { en: "I like technology", fr: "J'aime la technologie" },
    en: "Technology paths: web or mobile developer, data analyst, IT support, digital marketing, UI design. Start with one skill (for example web basics or spreadsheets and data), build 2 small projects for your portfolio, and add the certificate to your Passport. Remote gigs and internships are a good first step.",
    fr: "Parcours en technologie : développeur web ou mobile, analyste de données, support informatique, marketing digital, design d'interface. Commencez par une compétence (par exemple bases du web, ou tableur et données), réalisez 2 petits projets pour votre portfolio et ajoutez le certificat à votre Passeport. Les missions à distance et les stages sont un bon premier pas.",
    q: { en: "developer", fr: "developpeur" },
  },
  {
    id: "business",
    keys: {
      en: [
        "business",
        "sales",
        "selling",
        "marketing",
        "commerce",
        "trade",
        "management",
        "finance",
        "accounting",
        "bank",
        "entrepreneur",
      ],
      fr: [
        "commerce",
        "vente",
        "vendre",
        "marketing",
        "gestion",
        "finance",
        "comptabilite",
        "banque",
        "entreprise",
        "entrepreneur",
      ],
    },
    label: {
      en: "I like business and sales",
      fr: "J'aime le commerce et la vente",
    },
    en: "Business paths: sales and customer relations, accounting and finance support, marketing and social media, operations and logistics, or starting your own small business. Build communication, Excel and basic accounting, and show results (sales made, accounts kept). The Entrepreneur Hub has guides if you want to start something.",
    fr: "Parcours en commerce : vente et relation client, comptabilité et appui financier, marketing et réseaux sociaux, opérations et logistique, ou création de votre petite entreprise. Développez la communication, Excel et la comptabilité de base, et montrez des résultats (ventes réalisées, comptes tenus). Le Hub entrepreneur propose des guides si vous voulez vous lancer.",
    q: { en: "sales", fr: "vente" },
  },
  {
    id: "creative",
    keys: {
      en: [
        "creative",
        "design",
        "art",
        "music",
        "video",
        "photo",
        "photography",
        "writing",
        "fashion",
        "media",
      ],
      fr: [
        "creatif",
        "design",
        "art",
        "musique",
        "video",
        "photo",
        "photographie",
        "ecriture",
        "mode",
        "media",
      ],
    },
    label: { en: "I am creative", fr: "Je suis créatif" },
    en: "Creative paths: graphic or product design, photography and video, content creation, fashion and textile, copywriting. Clients value a portfolio more than a diploma: publish your best 5 pieces, take gigs to build a track record, and learn the business side (pricing, contracts).",
    fr: "Parcours créatifs : design graphique ou produit, photo et vidéo, création de contenu, mode et textile, rédaction. Les clients valorisent un portfolio plus qu'un diplôme : publiez vos 5 meilleures réalisations, prenez des prestations pour bâtir votre référence et apprenez le volet commercial (tarifs, contrats).",
    q: { en: "design", fr: "design" },
  },
  {
    id: "health",
    keys: {
      en: [
        "health",
        "medical",
        "nurse",
        "nursing",
        "care",
        "hospital",
        "pharmacy",
        "wellness",
      ],
      fr: [
        "sante",
        "medical",
        "infirmier",
        "infirmiere",
        "soin",
        "hopital",
        "pharmacie",
        "bien-etre",
      ],
    },
    label: { en: "I like health and care", fr: "J'aime la santé et le soin" },
    en: "Health paths: nursing and care assistance, community health, pharmacy support, medical administration, wellness. Many roles need a recognised diploma, so check the required qualification first, then build practical skills and first-aid training.",
    fr: "Parcours en santé : soins infirmiers et aide-soignant, santé communautaire, appui en pharmacie, administration médicale, bien-être. Beaucoup de postes exigent un diplôme reconnu : vérifiez d'abord la qualification requise, puis développez des compétences pratiques et une formation aux premiers secours.",
    q: { en: "health", fr: "sante" },
  },
  {
    id: "trades",
    keys: {
      en: [
        "trade",
        "trades",
        "technician",
        "mechanic",
        "electric",
        "electrician",
        "construction",
        "build",
        "plumbing",
        "solar",
        "hands-on",
        "engineering",
        "farming",
        "agriculture",
      ],
      fr: [
        "metier",
        "technicien",
        "mecanique",
        "electricite",
        "electricien",
        "construction",
        "batiment",
        "plomberie",
        "solaire",
        "manuel",
        "ingenierie",
        "agriculture",
        "agricole",
      ],
    },
    label: { en: "I prefer hands-on work", fr: "Je préfère le travail manuel" },
    en: "Hands-on paths: electrician, solar installer, mechanic, construction and finishing trades, agriculture and agri-business. Skilled trades are in demand: get certified training, build a reputation with small jobs through gigs, and add a certificate to your Passport so clients trust you.",
    fr: "Parcours manuels : électricien, installateur solaire, mécanicien, métiers du bâtiment et de la finition, agriculture et agrobusiness. Les métiers qualifiés sont demandés : suivez une formation certifiante, bâtissez votre réputation avec de petits chantiers via les prestations et ajoutez un certificat à votre Passeport pour inspirer confiance.",
    q: { en: "technician", fr: "technicien" },
  },
  {
    id: "teaching",
    keys: {
      en: [
        "teaching",
        "teacher",
        "education",
        "training",
        "tutor",
        "school",
        "coach",
      ],
      fr: [
        "enseignement",
        "enseignant",
        "professeur",
        "education",
        "formateur",
        "tuteur",
        "ecole",
      ],
    },
    label: { en: "I like teaching", fr: "J'aime enseigner" },
    en: "Teaching paths: school teacher, tutor, corporate trainer, or online instructor. You can publish a course on Carreraa from the Studio and earn from it, and mentoring is a good way to grow your network and reputation.",
    fr: "Parcours en enseignement : enseignant, répétiteur, formateur en entreprise ou formateur en ligne. Vous pouvez publier un cours sur Carreraa depuis le Studio et en tirer un revenu ; le mentorat est aussi un bon moyen de développer réseau et réputation.",
    q: { en: "teacher", fr: "enseignant" },
  },
];

export function matchInterests(question: string, max = 2) {
  const q = ` ${norm(question)} `;
  return INTERESTS.map((i) => ({
    i,
    score: [...i.keys.en, ...i.keys.fr].filter((k) =>
      q.includes(` ${norm(k)} `),
    ).length,
  }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((x) => x.i);
}
