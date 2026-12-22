// Demo course content (plain-text lesson bodies). Used by scripts/seed-demo.mjs.
const o = (...t) => t.map((text, i) => ({ id: "abcdef"[i], text }));

export const COURSES = [
  {
    key: "marketing",
    slug: "demo-marketing-digital-les-bases",
    lang: "fr",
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
    title: "Marketing digital : les bases pour les petites entreprises",
    subtitle:
      "Attirez et fidélisez vos clients grâce à WhatsApp, Facebook et un site simple.",
    description:
      "Ce cours d'introduction vous apprend à promouvoir une activité locale avec des outils gratuits ou peu coûteux. Vous définirez votre client idéal, créerez une présence sur les réseaux sociaux, rédigerez des messages efficaces et mesurerez vos résultats. Aucun prérequis : un smartphone et une connexion suffisent.",
    modules: [
      {
        title: "Comprendre le marketing digital",
        lessons: [
          {
            t: "Qu'est-ce que le marketing digital ?",
            min: 8,
            body: "Le marketing digital regroupe toutes les actions qui permettent de faire connaître un produit ou un service grâce à internet et au téléphone : réseaux sociaux, WhatsApp Business, moteurs de recherche, e-mail, SMS.\n\nPour une petite entreprise au Cameroun, son principal avantage est le coût : vous pouvez toucher des centaines de clients de Douala ou de Yaoundé avec un budget très réduit, et vous voyez rapidement ce qui fonctionne.\n\nLes trois questions de départ : à qui je m'adresse ? Quel problème est-ce que je résous pour lui ? Où est-il présent en ligne ? Répondre à ces questions avant de publier évite de perdre du temps et de l'argent.",
          },
          {
            t: "Définir votre client idéal",
            min: 10,
            body: "Un client idéal (ou « persona ») est une description réaliste de la personne qui achète le plus facilement chez vous : son âge, sa ville, son métier, ses habitudes d'achat, les réseaux qu'elle utilise.\n\nExemple : une couturière de Bonamoussadi vend des tenues sur mesure. Son client idéal est une femme de 25 à 40 ans, active, qui cherche des tenues pour des cérémonies et passe beaucoup de temps sur Facebook et WhatsApp.\n\nExercice : écrivez en cinq lignes le portrait de votre client idéal, puis listez ses trois plus grandes difficultés. Ce portrait guidera tous vos messages.",
          },
        ],
      },
      {
        title: "Se rendre visible",
        lessons: [
          {
            t: "Créer une page professionnelle et un compte WhatsApp Business",
            min: 12,
            body: "Séparez votre vie privée de votre activité : créez une page Facebook professionnelle et installez WhatsApp Business.\n\nSur WhatsApp Business, remplissez le profil (nom, adresse, horaires, description), créez un catalogue avec photos et prix, et configurez un message d'accueil et une réponse d'absence. Les étiquettes permettent de suivre les clients : nouveau, devis envoyé, payé, livré.\n\nSur Facebook, utilisez un logo net, une photo de couverture qui montre vos produits, et épinglez une publication qui explique comment commander.",
          },
          {
            t: "Écrire des publications qui donnent envie d'acheter",
            min: 12,
            body: "Une bonne publication contient quatre éléments : un accroche qui attire l'attention, un bénéfice clair pour le client, une preuve (photo réelle, avis, résultat) et un appel à l'action précis (« Écrivez-nous sur WhatsApp au … »).\n\nVariez les formats : photos avant/après, témoignages de clients, conseils pratiques, coulisses de fabrication, promotions limitées dans le temps.\n\nPubliez régulièrement — trois à cinq fois par semaine — plutôt que beaucoup un jour puis plus rien. Utilisez de vraies photos prises avec une bonne lumière naturelle : elles inspirent plus confiance que des images copiées.",
          },
          {
            t: "Mesurer vos résultats et améliorer",
            min: 9,
            body: "Ce qui ne se mesure pas ne s'améliore pas. Suivez chaque semaine quelques indicateurs simples : nombre de messages reçus, nombre de devis envoyés, nombre de ventes, et d'où viennent vos clients (« comment nous avez-vous connus ? »).\n\nComparez deux versions d'une publication (deux photos, deux prix d'appel) et gardez la meilleure. Les statistiques de page Facebook et de WhatsApp Business indiquent les heures où vos clients sont le plus actifs.\n\nFixez-vous un objectif réaliste pour le mois (par exemple 20 demandes de devis) et ajustez vos actions en fonction des chiffres.",
          },
        ],
      },
    ],
    quiz: [
      {
        kind: "single",
        prompt:
          "Quelle est la première étape avant de lancer une campagne de marketing digital ?",
        options: o(
          "Acheter de la publicité",
          "Définir son client idéal",
          "Créer un logo",
          "Ouvrir un compte TikTok",
        ),
        answer: "b",
        explanation:
          "Connaître votre client guide le choix des messages et des canaux.",
      },
      {
        kind: "true_false",
        prompt:
          "Il vaut mieux publier beaucoup un seul jour que régulièrement chaque semaine.",
        options: [],
        answer: false,
        explanation: "La régularité construit la confiance et la visibilité.",
      },
      {
        kind: "multi",
        prompt:
          "Quels éléments doit contenir une bonne publication commerciale ?",
        options: o(
          "Une accroche",
          "Un bénéfice pour le client",
          "Un appel à l'action",
          "Un texte très long sans photo",
        ),
        answer: ["a", "b", "c"],
        explanation: "Accroche, bénéfice, preuve et appel à l'action.",
      },
      {
        kind: "single",
        prompt: "Que permet de faire le catalogue de WhatsApp Business ?",
        options: o(
          "Présenter produits, photos et prix",
          "Envoyer des SMS gratuits",
          "Modifier son numéro",
          "Bloquer les clients",
        ),
        answer: "a",
      },
      {
        kind: "short",
        prompt:
          "Comment s'appelle la description réaliste de votre client type (un mot : « p… ») ?",
        options: [],
        answer: ["persona", "personas"],
        explanation: "On parle de persona.",
      },
    ],
  },
  {
    key: "excel",
    slug: "demo-excel-pour-la-gestion-d-entreprise",
    lang: "fr",
    level: "beginner",
    price: 15000,
    instructor: "fabrice",
    org: "ismn",
    category: "admin-office",
    skills: ["microsoft-excel", "budgeting", "data-analysis"],
    title: "Excel pour la gestion d'entreprise",
    subtitle:
      "Tableaux, formules et suivi de stock et de trésorerie pour gérer votre activité.",
    description:
      "Apprenez à utiliser Excel au quotidien : saisie propre des données, formules essentielles, mise en forme, tableaux croisés dynamiques et graphiques. Vous construirez un suivi de ventes et de trésorerie réutilisable dans votre entreprise ou votre emploi.",
    modules: [
      {
        title: "Les bases d'Excel",
        lessons: [
          {
            t: "Découvrir l'interface et saisir des données proprement",
            min: 10,
            body: "Un classeur Excel contient des feuilles, composées de lignes et de colonnes. Chaque case s'appelle une cellule (par exemple B3).\n\nBonnes pratiques de saisie : une ligne = un enregistrement (une vente), une colonne = une information (date, produit, quantité, prix). Gardez une seule ligne d'en-têtes, évitez les cellules fusionnées et ne laissez pas de lignes vides dans vos données.\n\nUtilisez le format adapté : Date, Nombre ou Monétaire. Pour le franc CFA, choisissez un format sans décimales.",
          },
          {
            t: "Les formules essentielles : SOMME, MOYENNE, SI",
            min: 14,
            body: 'Une formule commence toujours par le signe =. Exemples : =SOMME(C2:C20) additionne une plage ; =MOYENNE(C2:C20) calcule la moyenne ; =SI(D2>=50000;"Commande importante";"Standard") renvoie un texte selon une condition.\n\nPour calculer un total de ligne : =B2*C2 (quantité × prix). Recopiez la formule vers le bas en tirant la poignée de recopie.\n\nLes références absolues ($B$1) empêchent la cellule de changer quand on recopie ; elles servent, par exemple, pour un taux de TVA stocké dans une cellule unique.',
          },
        ],
      },
      {
        title: "Analyser et présenter",
        lessons: [
          {
            t: "Trier, filtrer et utiliser RECHERCHEV",
            min: 12,
            body: "Transformez vos données en tableau (Ctrl+T) pour activer les filtres et le tri en un clic. Vous pouvez trier les ventes par montant, filtrer un client précis ou une période.\n\nRECHERCHEV (ou RECHERCHEX dans les versions récentes) permet de retrouver une information dans une liste : =RECHERCHEV(A2;Produits!A:C;3;FAUX) renvoie le prix du produit dont le code est en A2.\n\nEn pratique : gardez une feuille « Produits » avec codes et prix, et saisissez uniquement le code dans vos ventes.",
          },
          {
            t: "Tableaux croisés dynamiques et graphiques",
            min: 15,
            body: "Un tableau croisé dynamique résume des centaines de lignes en quelques secondes : ventes par mois, par produit ou par vendeur.\n\nÉtapes : sélectionnez vos données, Insertion > Tableau croisé dynamique, glissez « Produit » en lignes et « Montant » en valeurs. Ajoutez « Mois » en colonnes pour comparer.\n\nInsérez ensuite un graphique : histogrammes pour comparer, courbes pour suivre l'évolution dans le temps, secteurs pour une répartition (à limiter à cinq parts). Un titre clair et des axes lisibles valent mieux que trop de couleurs.",
          },
          {
            t: "Construire un suivi de trésorerie mensuel",
            min: 14,
            body: "Créez une feuille avec les colonnes Date, Libellé, Catégorie, Entrée, Sortie, Solde. La formule du solde est =F1+D2-E2 (solde précédent + entrée − sortie).\n\nAjoutez un tableau croisé par catégorie (loyer, transport, stock, salaires) pour voir où part l'argent. Une mise en forme conditionnelle colore le solde en rouge quand il devient négatif.\n\nRituel recommandé : mettre à jour le fichier chaque soir et faire un point chaque fin de mois pour préparer le mois suivant.",
          },
        ],
      },
    ],
    quiz: [
      {
        kind: "single",
        prompt: "Par quel signe commence toute formule Excel ?",
        options: o("#", "=", "@", "$"),
        answer: "b",
      },
      {
        kind: "single",
        prompt: "Quelle formule additionne les cellules C2 à C20 ?",
        options: o(
          "=TOTAL(C2:C20)",
          "=SOMME(C2:C20)",
          "=AJOUT(C2;C20)",
          "=C2+C20",
        ),
        answer: "b",
      },
      {
        kind: "true_false",
        prompt:
          "Il est recommandé de fusionner les cellules dans un tableau de données.",
        options: [],
        answer: false,
        explanation:
          "Les cellules fusionnées gênent le tri, le filtre et les tableaux croisés.",
      },
      {
        kind: "multi",
        prompt: "Quels sont des usages d'un tableau croisé dynamique ?",
        options: o(
          "Résumer les ventes par mois",
          "Comparer les produits",
          "Envoyer des e-mails",
          "Calculer des totaux par vendeur",
        ),
        answer: ["a", "b", "d"],
      },
      {
        kind: "short",
        prompt:
          "Quel symbole place-t-on devant une lettre et un chiffre pour une référence absolue (ex. $B$1) ?",
        options: [],
        answer: ["$", "dollar"],
      },
    ],
  },
  {
    key: "business",
    slug: "demo-creer-sa-petite-entreprise-au-cameroun",
    lang: "fr",
    level: "beginner",
    price: 0,
    instructor: "didier",
    org: null,
    category: "entrepreneurship",
    skills: ["entrepreneurship", "business-planning", "budgeting"],
    title: "Créer sa petite entreprise au Cameroun",
    subtitle:
      "De l'idée à l'immatriculation : les étapes clés pour lancer votre activité.",
    description:
      "Un guide pratique pour passer de l'idée à une entreprise structurée : valider son idée, estimer ses coûts, choisir une forme juridique, accomplir les formalités et gérer ses premières ventes. Les repères réglementaires sont donnés à titre d'information : vérifiez toujours les démarches auprès du Centre de Formalités de Création d'Entreprises (CFCE).",
    modules: [
      {
        title: "Valider son idée",
        lessons: [
          {
            t: "Tester son idée avant d'investir",
            min: 10,
            body: "Avant de dépenser, vérifiez que des clients paieront réellement. Parlez à au moins dix clients potentiels : quel problème rencontrent-ils ? Combien paient-ils aujourd'hui pour le résoudre ?\n\nLancez un test minimal : vendre à cinq clients sans local ni stock important (précommandes, essai sur un marché, publication WhatsApp). Si personne n'achète, ajustez l'offre avant d'investir davantage.\n\nNotez vos hypothèses (prix, quantités, clients) et ce que les premiers tests confirment ou contredisent.",
          },
          {
            t: "Estimer ses coûts et son prix de vente",
            min: 12,
            body: "Séparez les coûts fixes (loyer, abonnement internet, salaire) des coûts variables (matières premières, transport, emballage). Le prix de vente doit couvrir les coûts variables d'une unité et contribuer aux coûts fixes.\n\nExemple : un atelier de jus coûte 250 FCFA par bouteille en matières et emballage, et 60 000 FCFA de coûts fixes par mois. Vendue 600 FCFA, chaque bouteille laisse 350 FCFA de marge ; il faut environ 172 bouteilles par mois pour atteindre le seuil de rentabilité.\n\nPrévoyez une réserve de trésorerie pour deux à trois mois.",
          },
        ],
      },
      {
        title: "Formaliser et gérer",
        lessons: [
          {
            t: "Choisir sa forme juridique",
            min: 12,
            body: "Au Cameroun, une petite activité peut débuter comme entreprenant (régime simplifié pour les très petites activités) ou être constituée en entreprise individuelle, SARL ou autre société selon les cas. Le choix dépend du capital, du nombre d'associés et de la protection souhaitée de votre patrimoine personnel.\n\nLes règles évoluent : contactez le CFCE, la chambre de commerce ou un conseiller pour confirmer les conditions actuelles et les coûts.\n\nPoints à prévoir dans tous les cas : un nom commercial disponible, une adresse, un numéro de contribuable et un compte distinct pour l'entreprise.",
          },
          {
            t: "Les formalités et obligations de base",
            min: 12,
            body: "Les démarches courantes : déclaration d'existence, immatriculation, numéro d'identifiant unique, carte de contribuable, et selon l'activité des autorisations spécifiques (hygiène, métiers réglementés).\n\nUne fois en activité : tenez un cahier de ventes et de dépenses, conservez les factures, respectez les échéances de déclaration fiscale et sociale.\n\nConseil : demandez toujours un reçu pour les frais officiels, et méfiez-vous des intermédiaires qui promettent des raccourcis.",
          },
          {
            t: "Gérer ses premières ventes et sa trésorerie",
            min: 10,
            body: "Distinguez l'argent de l'entreprise de votre argent personnel : payez-vous un salaire fixe plutôt que de piocher dans la caisse.\n\nSuivez chaque jour les ventes et les dépenses, même sur un simple cahier ou un tableur. Relancez rapidement les clients qui ont des impayés et négociez des délais avec les fournisseurs.\n\nCélébrez le premier mois bénéficiaire, puis réinvestissez de façon prudente : stock qui tourne vite, outil qui fait gagner du temps, formation.",
          },
        ],
      },
    ],
    quiz: [
      {
        kind: "single",
        prompt: "Pourquoi parler à des clients potentiels avant de se lancer ?",
        options: o(
          "Pour leur vendre tout de suite un gros stock",
          "Pour vérifier qu'un vrai problème existe et que l'on paiera pour sa solution",
          "Pour copier leur activité",
          "Pour obtenir un prêt",
        ),
        answer: "b",
      },
      {
        kind: "true_false",
        prompt: "Le loyer d'un local est un coût fixe.",
        options: [],
        answer: true,
      },
      {
        kind: "multi",
        prompt: "Quels sont des coûts variables ?",
        options: o(
          "Matières premières",
          "Emballage",
          "Loyer mensuel",
          "Transport des livraisons",
        ),
        answer: ["a", "b", "d"],
      },
      {
        kind: "single",
        prompt: "Où confirmer les démarches de création d'entreprise ?",
        options: o(
          "Au CFCE",
          "Sur un groupe de discussion anonyme",
          "Auprès d'un intermédiaire inconnu",
          "On ne peut pas les confirmer",
        ),
        answer: "a",
      },
      {
        kind: "short",
        prompt:
          "Comment appelle-t-on le niveau de ventes à partir duquel l'activité ne perd plus d'argent (deux mots : seuil de r…) ?",
        options: [],
        answer: ["rentabilité", "rentabilite"],
      },
    ],
  },
  {
    key: "web",
    slug: "demo-web-development-basics",
    lang: "en",
    level: "beginner",
    price: 25000,
    instructor: "fabrice",
    org: "ismn",
    category: "it-software",
    skills: ["html-and-css", "javascript", "git-and-version-control"],
    title: "Web Development Basics: HTML, CSS and JavaScript",
    subtitle: "Build and publish your first responsive web page from scratch.",
    description:
      "A hands-on introduction to the three building blocks of the web. You will write semantic HTML, style a mobile-friendly layout with CSS, add interactivity with JavaScript and publish your page. All exercises run in a browser and a free code editor, with light data usage in mind.",
    modules: [
      {
        title: "Structure and style",
        lessons: [
          {
            t: "How the web works and your first HTML page",
            min: 12,
            body: "When you open a website, your browser asks a server for files and displays them. The three core languages are HTML (structure and content), CSS (appearance) and JavaScript (behaviour).\n\nA minimal page: <!doctype html>, then <html>, <head> with a <title>, and <body> with a heading <h1> and paragraphs <p>. Use semantic tags such as <header>, <main>, <nav> and <footer> so that both people and search engines understand the page.\n\nExercise: create index.html with a heading, a paragraph about yourself and a list of three skills, then open it in your browser.",
          },
          {
            t: "Styling with CSS and building a responsive layout",
            min: 16,
            body: 'CSS rules select elements and set properties: h1 { color: #0b5; font-size: 2rem; }. Link a stylesheet with <link rel="stylesheet" href="style.css">.\n\nUse the box model (content, padding, border, margin) to control spacing, and Flexbox to align items: display: flex; gap: 1rem; flex-wrap: wrap;.\n\nMake the page mobile-first. Start with a single column for small screens, then add a media query such as @media (min-width: 768px) { ... } to create two columns on larger screens. Test using the responsive mode in your browser\'s developer tools.',
          },
        ],
      },
      {
        title: "Interactivity and publishing",
        lessons: [
          {
            t: "JavaScript fundamentals",
            min: 16,
            body: 'JavaScript stores values in variables (const price = 2500;), makes decisions with if statements and repeats actions with loops. Functions group reusable logic: function total(a, b) { return a + b; }.\n\nArrays and objects hold collections of data: const products = [{ name: "Bread", price: 200 }]. Methods such as map and filter transform them.\n\nUse console.log() to inspect values while you learn; the browser console is your best debugging friend.',
          },
          {
            t: "Making the page interactive with the DOM",
            min: 14,
            body: 'The DOM is the browser\'s live model of your page. Select elements with document.querySelector("#menu") and react to events with addEventListener("click", handler).\n\nExample: toggle a mobile menu by adding or removing a CSS class when a button is clicked. Always keep the page usable without scripts for basic content, and make buttons keyboard-accessible by using real <button> elements.\n\nExercise: add a button that shows or hides a section of your page.',
          },
          {
            t: "Version control with Git and publishing your site",
            min: 12,
            body: 'Git records the history of your project. Core commands: git init, git add ., git commit -m "message", git push. Commit small, meaningful changes with clear messages.\n\nCreate a free GitHub account, push your repository, then enable GitHub Pages (or a similar free static host) to publish your site at a public link you can add to your CV and Carreraa portfolio.\n\nBefore sharing, check that images are compressed, text is readable on a phone and links work.',
          },
        ],
      },
    ],
    quiz: [
      {
        kind: "single",
        prompt: "Which language controls the appearance of a web page?",
        options: o("HTML", "CSS", "Git", "SQL"),
        answer: "b",
      },
      {
        kind: "true_false",
        prompt:
          "A mobile-first approach starts with the layout for small screens.",
        options: [],
        answer: true,
      },
      {
        kind: "multi",
        prompt: "Which of these are semantic HTML elements?",
        options: o("<header>", "<main>", "<footer>", "<blinkbox>"),
        answer: ["a", "b", "c"],
      },
      {
        kind: "single",
        prompt: "Which command saves a snapshot of your changes in Git?",
        options: o("git push", "git commit", "git init", "git clone"),
        answer: "b",
      },
      {
        kind: "short",
        prompt:
          "What does the acronym DOM stand for? (three words: Document ___ Model)",
        options: [],
        answer: ["object"],
        explanation: "Document Object Model.",
      },
    ],
  },
  {
    key: "career",
    slug: "demo-cv-and-interview-skills",
    lang: "en",
    level: "beginner",
    price: 0,
    instructor: "didier",
    org: null,
    category: "soft-skills",
    skills: ["communication", "problem-solving", "time-management"],
    title: "CV and Interview Skills for Job Seekers",
    subtitle:
      "Write a clear CV, prepare strong answers and avoid common recruitment scams.",
    description:
      "A practical course for first-time and returning job seekers in Cameroon. Learn how recruiters read a CV, how to structure it, how to prepare for interviews in French or English, how to follow up professionally, and how to recognise job scams before you lose money or personal data.",
    modules: [
      {
        title: "A CV that gets read",
        lessons: [
          {
            t: "What recruiters look for in 30 seconds",
            min: 8,
            body: "Recruiters often scan a CV in under a minute. They look for: a clear target role, relevant experience or projects, concrete results, and easy-to-find contact details.\n\nKeep it to one page (two for long experience). Use a clean font, consistent dates and no photo unless the employer asks for it. Put the most relevant information first.\n\nEvery CV should be adapted to the job: reuse the key words from the offer when they truthfully describe your skills.",
          },
          {
            t: "Writing your experience and achievements",
            min: 12,
            body: 'Describe what you achieved, not just what you were responsible for. Start bullets with action verbs and add numbers when possible.\n\nWeak: "Responsible for sales." Strong: "Sold 40 phones per month in a shop in Akwa, increasing monthly revenue by 20%."\n\nNo formal experience? Include internships, volunteering, school projects, freelance work and training. Add a skills section that matches the job and link to your Carreraa passport so employers can verify your credentials.',
          },
        ],
      },
      {
        title: "Interviews and safe job search",
        lessons: [
          {
            t: "Preparing for the interview",
            min: 12,
            body: 'Research the company: what it does, who its customers are, recent news. Prepare short stories using the STAR method: Situation, Task, Action, Result.\n\nExpect questions such as "Tell me about yourself", "Why do you want this job?" and "Describe a difficult situation you solved". Practise answering aloud in the language of the interview, in two minutes or less.\n\nPlan logistics: route and travel time, documents to bring, a charged phone and appropriate clothing. Arrive ten minutes early.',
          },
          {
            t: "During and after the interview",
            min: 10,
            body: "Greet politely, listen to each question fully and answer with examples. It is fine to take a moment to think. Ask two or three good questions at the end: What would success look like in the first three months? How is the team organised?\n\nSend a short thank-you message within 24 hours. If you do not hear back by the date given, follow up once, politely.\n\nFor salary questions, research typical ranges for the role and city and give a range rather than a single number.",
          },
          {
            t: "Spotting and avoiding job scams",
            min: 10,
            body: 'Warning signs: the employer asks you to pay a fee for the interview, training, a visa or a uniform; the offer promises a very high salary for no experience; communication happens only through personal e-mail or WhatsApp; the company has no verifiable address or website.\n\nLegitimate employers do not charge candidates to apply. Never share your ID or bank details before a confirmed written offer, and never send money to "secure" a job.\n\nIf an offer looks suspicious, use the report button on the listing and tell a friend or mentor before you reply.',
          },
        ],
      },
    ],
    quiz: [
      {
        kind: "single",
        prompt: "How long do recruiters often spend on a first scan of a CV?",
        options: o(
          "Under one minute",
          "Thirty minutes",
          "Two hours",
          "A full day",
        ),
        answer: "a",
      },
      {
        kind: "true_false",
        prompt:
          "A legitimate employer may ask you to pay a fee to attend an interview.",
        options: [],
        answer: false,
        explanation: "Legitimate employers do not charge candidates.",
      },
      {
        kind: "single",
        prompt: "What does the S in the STAR method stand for?",
        options: o("Salary", "Situation", "Skill", "Schedule"),
        answer: "b",
      },
      {
        kind: "multi",
        prompt: "Which are strong ways to describe experience on a CV?",
        options: o(
          "Use action verbs",
          "Include numbers and results",
          "List only duties",
          "Tailor it to the job",
        ),
        answer: ["a", "b", "d"],
      },
      {
        kind: "short",
        prompt:
          "What should you send within 24 hours after an interview? (a short thank-you ...)",
        options: [],
        answer: ["message", "email", "e-mail", "note"],
      },
    ],
  },
];
