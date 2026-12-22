// Translation twins of the demo courses (FR course -> EN twin, EN course -> FR twin).
// Same level / price / instructor / org / category / skills; answer keys are identical to the originals.
// key = `<key>-<lang>`, slug = `<slug>-<lang>` (still prefixed "demo-"). Used by scripts/seed-demo.mjs.
const o = (...t) => t.map((text, i) => ({ id: "abcdef"[i], text }));

export const TWINS = [
  {
    key: "marketing-en",
    of: "marketing",
    slug: "demo-marketing-digital-les-bases-en",
    lang: "en",
    level: "beginner",
    price: 0,
    instructor: "fabrice",
    org: "ismn",
    category: "marketing-sales",
    skills: [
      "digital-marketing",
      "social-media-management",
      "content-marketing",
    ],
    title: "Digital Marketing: The Basics for Small Businesses",
    subtitle:
      "Attract and retain customers with WhatsApp, Facebook and a simple website.",
    description:
      "This introductory course teaches you how to promote a local business using free or low-cost tools. You will define your ideal customer, build a presence on social media, write effective messages and measure your results. No prerequisites: a smartphone and an internet connection are enough.",
    modules: [
      {
        title: "Understanding digital marketing",
        lessons: [
          {
            t: "What is digital marketing?",
            min: 8,
            body: "Digital marketing covers every action that promotes a product or service through the internet and the phone: social media, WhatsApp Business, search engines, e-mail and SMS.\n\nFor a small business in Cameroon, its main advantage is cost: you can reach hundreds of customers in Douala or Yaoundé on a very small budget, and you quickly see what works.\n\nThe three starting questions: who am I talking to? What problem do I solve for them? Where are they online? Answering these before you post saves time and money.",
          },
          {
            t: "Defining your ideal customer",
            min: 10,
            body: 'An ideal customer (or "persona") is a realistic description of the person who most easily buys from you: age, city, job, buying habits and the networks they use.\n\nExample: a dressmaker in Bonamoussadi sells made-to-measure outfits. Her ideal customer is a working woman aged 25 to 40 who looks for outfits for ceremonies and spends a lot of time on Facebook and WhatsApp.\n\nExercise: write a five-line portrait of your ideal customer, then list their three biggest difficulties. This portrait will guide all your messages.',
          },
        ],
      },
      {
        title: "Becoming visible",
        lessons: [
          {
            t: "Creating a business page and a WhatsApp Business account",
            min: 12,
            body: "Separate your private life from your business: create a professional Facebook page and install WhatsApp Business.\n\nOn WhatsApp Business, fill in the profile (name, address, opening hours, description), create a catalogue with photos and prices, and set up a greeting message and an away message. Labels help you track customers: new, quote sent, paid, delivered.\n\nOn Facebook, use a sharp logo, a cover photo that shows your products, and pin a post that explains how to order.",
          },
          {
            t: "Writing posts that make people want to buy",
            min: 12,
            body: 'A good post contains four elements: a hook that grabs attention, a clear benefit for the customer, proof (a real photo, a review, a result) and a precise call to action ("Message us on WhatsApp at …").\n\nVary the formats: before/after photos, customer testimonials, practical tips, behind-the-scenes of your work, time-limited promotions.\n\nPost regularly — three to five times a week — rather than a lot on one day and then nothing. Use real photos taken in good natural light: they inspire more trust than copied images.',
          },
          {
            t: "Measuring your results and improving",
            min: 9,
            body: 'What is not measured cannot be improved. Each week, track a few simple indicators: number of messages received, number of quotes sent, number of sales, and where your customers come from ("how did you hear about us?").\n\nCompare two versions of a post (two photos, two introductory prices) and keep the better one. Facebook page statistics and WhatsApp Business insights show the hours when your customers are most active.\n\nSet a realistic goal for the month (for example 20 quote requests) and adjust your actions according to the numbers.',
          },
        ],
      },
    ],
    quiz: [
      {
        kind: "single",
        prompt:
          "What is the first step before launching a digital marketing campaign?",
        options: o(
          "Buy advertising",
          "Define your ideal customer",
          "Create a logo",
          "Open a TikTok account",
        ),
        answer: "b",
        explanation:
          "Knowing your customer guides the choice of messages and channels.",
      },
      {
        kind: "true_false",
        prompt:
          "It is better to post a lot on one day than regularly every week.",
        options: [],
        answer: false,
        explanation: "Consistency builds trust and visibility.",
      },
      {
        kind: "multi",
        prompt: "Which elements should a good sales post contain?",
        options: o(
          "A hook",
          "A benefit for the customer",
          "A call to action",
          "A very long text with no photo",
        ),
        answer: ["a", "b", "c"],
        explanation: "Hook, benefit, proof and call to action.",
      },
      {
        kind: "single",
        prompt: "What does the WhatsApp Business catalogue let you do?",
        options: o(
          "Show products, photos and prices",
          "Send free SMS",
          "Change your phone number",
          "Block customers",
        ),
        answer: "a",
      },
      {
        kind: "short",
        prompt:
          'What is the realistic description of your typical customer called (one word: "p…")?',
        options: [],
        answer: ["persona", "personas", "buyer persona"],
        explanation: "It is called a persona.",
      },
    ],
  },
  {
    key: "excel-en",
    of: "excel",
    slug: "demo-excel-pour-la-gestion-d-entreprise-en",
    lang: "en",
    level: "beginner",
    price: 15000,
    instructor: "fabrice",
    org: "ismn",
    category: "admin-office",
    skills: ["microsoft-excel", "budgeting", "data-analysis"],
    title: "Excel for Business Management",
    subtitle:
      "Tables, formulas, and stock and cash-flow tracking to run your business.",
    description:
      "Learn to use Excel day to day: clean data entry, essential formulas, formatting, pivot tables and charts. You will build a sales and cash-flow tracker that you can reuse in your business or your job.",
    modules: [
      {
        title: "Excel basics",
        lessons: [
          {
            t: "Discovering the interface and entering data cleanly",
            min: 10,
            body: "An Excel workbook contains sheets made of rows and columns. Each box is called a cell (for example B3).\n\nGood entry practices: one row = one record (a sale), one column = one piece of information (date, product, quantity, price). Keep a single header row, avoid merged cells and do not leave blank rows inside your data.\n\nUse the right format: Date, Number or Currency. For the CFA franc, choose a format without decimals.",
          },
          {
            t: "Essential formulas: SUM, AVERAGE, IF",
            min: 14,
            body: 'A formula always starts with the = sign. Examples: =SUM(C2:C20) adds a range; =AVERAGE(C2:C20) calculates the average; =IF(D2>=50000,"Large order","Standard") returns text based on a condition.\n\nTo calculate a row total: =B2*C2 (quantity × price). Copy the formula down by dragging the fill handle.\n\nAbsolute references ($B$1) stop the cell from changing when you copy; they are used, for example, for a VAT rate stored in a single cell.\n\nNote: in some regional settings, the separator between arguments is a semicolon instead of a comma.',
          },
        ],
      },
      {
        title: "Analysing and presenting",
        lessons: [
          {
            t: "Sorting, filtering and using VLOOKUP",
            min: 12,
            body: 'Turn your data into a table (Ctrl+T) to enable one-click filters and sorting. You can sort sales by amount or filter a specific customer or period.\n\nVLOOKUP (or XLOOKUP in recent versions) retrieves information from a list: =VLOOKUP(A2,Products!A:C,3,FALSE) returns the price of the product whose code is in A2.\n\nIn practice: keep a "Products" sheet with codes and prices, and enter only the code in your sales.',
          },
          {
            t: "Pivot tables and charts",
            min: 15,
            body: 'A pivot table summarises hundreds of rows in seconds: sales by month, by product or by salesperson.\n\nSteps: select your data, Insert > PivotTable, drag "Product" to rows and "Amount" to values. Add "Month" to columns to compare.\n\nThen insert a chart: column charts to compare, line charts to follow change over time, pie charts for a breakdown (limit to five slices). A clear title and readable axes are worth more than lots of colours.',
          },
          {
            t: "Building a monthly cash-flow tracker",
            min: 14,
            body: "Create a sheet with the columns Date, Description, Category, Income, Expense, Balance. The balance formula is =F1+D2-E2 (previous balance + income − expense).\n\nAdd a pivot table by category (rent, transport, stock, salaries) to see where the money goes. Conditional formatting turns the balance red when it becomes negative.\n\nRecommended routine: update the file every evening and do a review at the end of each month to prepare the next one.",
          },
        ],
      },
    ],
    quiz: [
      {
        kind: "single",
        prompt: "Which sign does every Excel formula start with?",
        options: o("#", "=", "@", "$"),
        answer: "b",
      },
      {
        kind: "single",
        prompt: "Which formula adds cells C2 to C20?",
        options: o("=TOTAL(C2:C20)", "=SUM(C2:C20)", "=ADD(C2;C20)", "=C2+C20"),
        answer: "b",
      },
      {
        kind: "true_false",
        prompt: "Merging cells in a data table is recommended.",
        options: [],
        answer: false,
        explanation:
          "Merged cells get in the way of sorting, filtering and pivot tables.",
      },
      {
        kind: "multi",
        prompt: "What are uses of a pivot table?",
        options: o(
          "Summarising sales by month",
          "Comparing products",
          "Sending e-mails",
          "Calculating totals by salesperson",
        ),
        answer: ["a", "b", "d"],
      },
      {
        kind: "short",
        prompt:
          "Which symbol is placed before a column letter and a row number to make an absolute reference (e.g. $B$1)?",
        options: [],
        answer: ["$", "dollar", "dollar sign"],
      },
    ],
  },
  {
    key: "business-en",
    of: "business",
    slug: "demo-creer-sa-petite-entreprise-au-cameroun-en",
    lang: "en",
    level: "beginner",
    price: 0,
    instructor: "didier",
    org: null,
    category: "entrepreneurship",
    skills: ["entrepreneurship", "business-planning", "budgeting"],
    title: "Starting Your Small Business in Cameroon",
    subtitle:
      "From idea to registration: the key steps to launch your business.",
    description:
      "A practical guide to going from an idea to a structured business: validating your idea, estimating your costs, choosing a legal form, completing the formalities and managing your first sales. Regulatory information is given for guidance only: always check the procedures with the Business Formalities Centre (CFCE).",
    modules: [
      {
        title: "Validating your idea",
        lessons: [
          {
            t: "Testing your idea before investing",
            min: 10,
            body: "Before you spend money, check that customers will really pay. Talk to at least ten potential customers: what problem do they face? How much do they pay today to solve it?\n\nRun a minimal test: sell to five customers without a shop or large stock (pre-orders, a trial at a market, a WhatsApp post). If nobody buys, adjust your offer before investing more.\n\nWrite down your assumptions (price, quantities, customers) and what the first tests confirm or contradict.",
          },
          {
            t: "Estimating your costs and selling price",
            min: 12,
            body: "Separate fixed costs (rent, internet subscription, salary) from variable costs (raw materials, transport, packaging). The selling price must cover the variable costs of one unit and contribute to the fixed costs.\n\nExample: a juice workshop spends 250 FCFA per bottle on ingredients and packaging, and 60,000 FCFA of fixed costs per month. Sold at 600 FCFA, each bottle leaves a 350 FCFA margin; you need about 172 bottles a month to break even.\n\nKeep a cash reserve to cover two to three months.",
          },
        ],
      },
      {
        title: "Formalising and managing",
        lessons: [
          {
            t: "Choosing your legal form",
            min: 12,
            body: 'In Cameroon, a small business can start as an "entreprenant" (a simplified regime for very small activities) or be set up as a sole proprietorship, a limited liability company (SARL) or another type of company, depending on the case. The choice depends on capital, the number of partners and the protection you want for your personal assets.\n\nRules change: contact the CFCE, the chamber of commerce or an adviser to confirm current conditions and costs.\n\nIn every case, plan for: an available trade name, an address, a taxpayer number and a separate bank account for the business.',
          },
          {
            t: "Basic formalities and obligations",
            min: 12,
            body: "Common procedures: declaration of existence, registration, unique identification number, taxpayer card and, depending on the activity, specific authorisations (hygiene, regulated trades).\n\nOnce you are operating: keep a book of sales and expenses, keep your invoices, and meet tax and social-security filing deadlines.\n\nTip: always ask for a receipt for official fees, and beware of intermediaries who promise shortcuts.",
          },
          {
            t: "Managing your first sales and cash flow",
            min: 10,
            body: "Keep the business's money separate from your own: pay yourself a fixed salary rather than dipping into the till.\n\nTrack sales and expenses every day, even in a simple notebook or spreadsheet. Follow up quickly on customers with unpaid invoices and negotiate payment terms with suppliers.\n\nCelebrate your first profitable month, then reinvest carefully: fast-moving stock, a tool that saves time, training.",
          },
        ],
      },
    ],
    quiz: [
      {
        kind: "single",
        prompt: "Why talk to potential customers before starting?",
        options: o(
          "To sell them a large stock right away",
          "To check that a real problem exists and that people will pay for your solution",
          "To copy their business",
          "To obtain a loan",
        ),
        answer: "b",
      },
      {
        kind: "true_false",
        prompt: "The rent for premises is a fixed cost.",
        options: [],
        answer: true,
      },
      {
        kind: "multi",
        prompt: "Which are variable costs?",
        options: o(
          "Raw materials",
          "Packaging",
          "Monthly rent",
          "Delivery transport",
        ),
        answer: ["a", "b", "d"],
      },
      {
        kind: "single",
        prompt: "Where can you confirm the business registration procedures?",
        options: o(
          "At the CFCE",
          "In an anonymous discussion group",
          "From an unknown intermediary",
          "They cannot be confirmed",
        ),
        answer: "a",
      },
      {
        kind: "short",
        prompt:
          "What is the sales level at which the business stops losing money called (two words: break-even ___)?",
        options: [],
        answer: [
          "point",
          "break-even point",
          "break even point",
          "breakeven point",
        ],
      },
    ],
  },
  {
    key: "web-fr",
    of: "web",
    slug: "demo-web-development-basics-fr",
    lang: "fr",
    level: "beginner",
    price: 25000,
    instructor: "fabrice",
    org: "ismn",
    category: "it-software",
    skills: ["html-and-css", "javascript", "git-and-version-control"],
    title: "Les bases du développement web : HTML, CSS et JavaScript",
    subtitle:
      "Créez et publiez votre première page web responsive à partir de zéro.",
    description:
      "Une introduction pratique aux trois piliers du web. Vous écrirez du HTML sémantique, mettrez en forme une page adaptée aux mobiles avec CSS, ajouterez de l'interactivité avec JavaScript et publierez votre page. Tous les exercices se font dans un navigateur et un éditeur de code gratuit, en limitant la consommation de données.",
    modules: [
      {
        title: "Structure et style",
        lessons: [
          {
            t: "Comment fonctionne le web et votre première page HTML",
            min: 12,
            body: "Quand vous ouvrez un site web, votre navigateur demande des fichiers à un serveur et les affiche. Les trois langages de base sont HTML (structure et contenu), CSS (apparence) et JavaScript (comportement).\n\nUne page minimale : <!doctype html>, puis <html>, <head> avec un <title>, et <body> avec un titre <h1> et des paragraphes <p>. Utilisez des balises sémantiques comme <header>, <main>, <nav> et <footer> pour que les personnes comme les moteurs de recherche comprennent la page.\n\nExercice : créez un fichier index.html avec un titre, un paragraphe sur vous et une liste de trois compétences, puis ouvrez-le dans votre navigateur.",
          },
          {
            t: "Mise en forme avec CSS et création d'une mise en page responsive",
            min: 16,
            body: 'Les règles CSS sélectionnent des éléments et définissent des propriétés : h1 { color: #0b5; font-size: 2rem; }. Reliez une feuille de style avec <link rel="stylesheet" href="style.css">.\n\nUtilisez le modèle de boîte (contenu, marge intérieure, bordure, marge extérieure) pour contrôler les espacements, et Flexbox pour aligner les éléments : display: flex; gap: 1rem; flex-wrap: wrap;.\n\nAdoptez l\'approche « mobile d\'abord » : commencez par une seule colonne pour les petits écrans, puis ajoutez une media query comme @media (min-width: 768px) { ... } pour créer deux colonnes sur les grands écrans. Testez avec le mode responsive des outils de développement de votre navigateur.',
          },
        ],
      },
      {
        title: "Interactivité et publication",
        lessons: [
          {
            t: "Les fondamentaux de JavaScript",
            min: 16,
            body: 'JavaScript stocke des valeurs dans des variables (const prix = 2500;), prend des décisions avec des instructions if et répète des actions avec des boucles. Les fonctions regroupent une logique réutilisable : function total(a, b) { return a + b; }.\n\nLes tableaux et les objets contiennent des collections de données : const produits = [{ nom: "Pain", prix: 200 }]. Des méthodes comme map et filter les transforment.\n\nUtilisez console.log() pour inspecter les valeurs pendant votre apprentissage : la console du navigateur est votre meilleure alliée pour déboguer.',
          },
          {
            t: "Rendre la page interactive avec le DOM",
            min: 14,
            body: 'Le DOM est le modèle vivant de votre page dans le navigateur. Sélectionnez des éléments avec document.querySelector("#menu") et réagissez aux événements avec addEventListener("click", gestionnaire).\n\nExemple : afficher ou masquer un menu mobile en ajoutant ou en retirant une classe CSS au clic sur un bouton. Gardez toujours le contenu de base utilisable sans script, et rendez les boutons accessibles au clavier en utilisant de vrais éléments <button>.\n\nExercice : ajoutez un bouton qui affiche ou masque une section de votre page.',
          },
          {
            t: "Gestion de versions avec Git et publication de votre site",
            min: 12,
            body: 'Git enregistre l\'historique de votre projet. Commandes essentielles : git init, git add ., git commit -m "message", git push. Faites des commits petits et pertinents, avec des messages clairs.\n\nCréez un compte GitHub gratuit, envoyez votre dépôt, puis activez GitHub Pages (ou un hébergeur statique gratuit similaire) pour publier votre site à une adresse publique que vous pourrez ajouter à votre CV et à votre portfolio Carreraa.\n\nAvant de partager, vérifiez que les images sont compressées, que le texte est lisible sur un téléphone et que les liens fonctionnent.',
          },
        ],
      },
    ],
    quiz: [
      {
        kind: "single",
        prompt: "Quel langage contrôle l'apparence d'une page web ?",
        options: o("HTML", "CSS", "Git", "SQL"),
        answer: "b",
      },
      {
        kind: "true_false",
        prompt:
          "L'approche « mobile d'abord » commence par la mise en page des petits écrans.",
        options: [],
        answer: true,
      },
      {
        kind: "multi",
        prompt: "Lesquels de ces éléments HTML sont sémantiques ?",
        options: o("<header>", "<main>", "<footer>", "<blinkbox>"),
        answer: ["a", "b", "c"],
      },
      {
        kind: "single",
        prompt:
          "Quelle commande enregistre un instantané de vos modifications dans Git ?",
        options: o("git push", "git commit", "git init", "git clone"),
        answer: "b",
      },
      {
        kind: "short",
        prompt:
          "Que signifie l'acronyme DOM ? (trois mots : Document ___ Model)",
        options: [],
        answer: ["object", "objet"],
        explanation: "Document Object Model.",
      },
    ],
  },
  {
    key: "career-fr",
    of: "career",
    slug: "demo-cv-and-interview-skills-fr",
    lang: "fr",
    level: "beginner",
    price: 0,
    instructor: "didier",
    org: null,
    category: "soft-skills",
    skills: ["communication", "problem-solving", "time-management"],
    title: "CV et entretiens : les clés pour les chercheurs d'emploi",
    subtitle:
      "Rédigez un CV clair, préparez des réponses solides et évitez les arnaques au recrutement.",
    description:
      "Un cours pratique pour les personnes qui cherchent leur premier emploi ou reprennent une activité au Cameroun. Apprenez comment les recruteurs lisent un CV, comment le structurer, comment préparer un entretien en français ou en anglais, comment relancer de façon professionnelle et comment reconnaître les arnaques à l'emploi avant de perdre de l'argent ou des données personnelles.",
    modules: [
      {
        title: "Un CV qui se fait lire",
        lessons: [
          {
            t: "Ce que les recruteurs cherchent en 30 secondes",
            min: 8,
            body: "Les recruteurs parcourent souvent un CV en moins d'une minute. Ils cherchent : un poste visé clair, une expérience ou des projets pertinents, des résultats concrets et des coordonnées faciles à trouver.\n\nLimitez-vous à une page (deux en cas de longue expérience). Utilisez une police sobre, des dates cohérentes et pas de photo, sauf si l'employeur la demande. Placez en premier les informations les plus pertinentes.\n\nChaque CV doit être adapté au poste : reprenez les mots-clés de l'offre lorsqu'ils décrivent honnêtement vos compétences.",
          },
          {
            t: "Rédiger votre expérience et vos réalisations",
            min: 12,
            body: "Décrivez ce que vous avez accompli, pas seulement vos responsabilités. Commencez chaque ligne par un verbe d'action et ajoutez des chiffres quand c'est possible.\n\nFaible : « Responsable des ventes. » Efficace : « Vente de 40 téléphones par mois dans une boutique d'Akwa, avec une hausse de 20 % du chiffre d'affaires mensuel. »\n\nPas d'expérience formelle ? Mentionnez stages, bénévolat, projets scolaires, missions freelance et formations. Ajoutez une section de compétences adaptée au poste et un lien vers votre passeport Carreraa pour que les employeurs puissent vérifier vos qualifications.",
          },
        ],
      },
      {
        title: "Entretiens et recherche d'emploi en sécurité",
        lessons: [
          {
            t: "Préparer l'entretien",
            min: 12,
            body: "Renseignez-vous sur l'entreprise : son activité, ses clients, ses actualités récentes. Préparez de courtes histoires avec la méthode STAR : Situation, Tâche, Action, Résultat.\n\nAttendez-vous à des questions comme « Parlez-moi de vous », « Pourquoi voulez-vous ce poste ? » et « Décrivez une situation difficile que vous avez résolue ». Entraînez-vous à répondre à voix haute, dans la langue de l'entretien, en deux minutes maximum.\n\nOrganisez la logistique : trajet et temps de déplacement, documents à apporter, téléphone chargé et tenue appropriée. Arrivez dix minutes en avance.",
          },
          {
            t: "Pendant et après l'entretien",
            min: 10,
            body: "Saluez poliment, écoutez chaque question jusqu'au bout et répondez avec des exemples. Il est tout à fait normal de prendre un instant pour réfléchir. Posez deux ou trois bonnes questions à la fin : à quoi ressemblerait une réussite dans les trois premiers mois ? Comment l'équipe est-elle organisée ?\n\nEnvoyez un court message de remerciement dans les 24 heures. Si vous n'avez pas de réponse à la date annoncée, relancez une seule fois, poliment.\n\nPour les questions de salaire, renseignez-vous sur les fourchettes habituelles pour le poste et la ville, et donnez une fourchette plutôt qu'un chiffre unique.",
          },
          {
            t: "Repérer et éviter les arnaques à l'emploi",
            min: 10,
            body: "Signaux d'alerte : l'employeur vous demande de payer des frais pour l'entretien, une formation, un visa ou un uniforme ; l'offre promet un salaire très élevé sans expérience ; les échanges se font uniquement par e-mail personnel ou WhatsApp ; l'entreprise n'a ni adresse ni site web vérifiable.\n\nLes employeurs sérieux ne font pas payer les candidats. Ne partagez jamais votre pièce d'identité ni vos coordonnées bancaires avant une offre écrite confirmée, et n'envoyez jamais d'argent pour « sécuriser » un poste.\n\nSi une offre vous semble suspecte, utilisez le bouton de signalement de l'annonce et parlez-en à un ami ou à un mentor avant de répondre.",
          },
        ],
      },
    ],
    quiz: [
      {
        kind: "single",
        prompt:
          "Combien de temps les recruteurs consacrent-ils souvent à une première lecture d'un CV ?",
        options: o(
          "Moins d'une minute",
          "Trente minutes",
          "Deux heures",
          "Une journée entière",
        ),
        answer: "a",
      },
      {
        kind: "true_false",
        prompt:
          "Un employeur sérieux peut vous demander de payer des frais pour passer un entretien.",
        options: [],
        answer: false,
        explanation: "Les employeurs sérieux ne font pas payer les candidats.",
      },
      {
        kind: "single",
        prompt: "Que signifie le S dans la méthode STAR ?",
        options: o("Salaire", "Situation", "Savoir-faire", "Séance"),
        answer: "b",
      },
      {
        kind: "multi",
        prompt:
          "Quelles sont de bonnes façons de décrire une expérience dans un CV ?",
        options: o(
          "Utiliser des verbes d'action",
          "Ajouter des chiffres et des résultats",
          "Lister uniquement les tâches",
          "L'adapter au poste",
        ),
        answer: ["a", "b", "d"],
      },
      {
        kind: "short",
        prompt:
          "Que faut-il envoyer dans les 24 heures après un entretien ? (un court ... de remerciement)",
        options: [],
        answer: ["message", "email", "e-mail", "mail", "mot", "courriel"],
      },
    ],
  },
];
