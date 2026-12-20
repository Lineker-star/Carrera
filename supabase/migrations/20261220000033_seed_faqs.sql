-- 0033: the landing page FAQ moves from static strings to the CMS table (editable in the admin console).
insert into public.faqs (question, answer, position, published) values
 (jsonb_build_object('en','Is Carrera free?','fr','Carrera est-il gratuit ?'),
  jsonb_build_object('en','Creating a profile and building your Skill Passport is free. Some courses are free and others are paid. Paid options will be announced before they open.',
                     'fr','Créer un profil et construire votre Passeport de compétences est gratuit. Certains cours sont gratuits, d''autres payants. Les options payantes seront annoncées avant leur ouverture.'), 10, true),
 (jsonb_build_object('en','Will it use a lot of mobile data?','fr','Cela consomme-t-il beaucoup de données mobiles ?'),
  jsonb_build_object('en','No. Carrera is designed to be light: pages are small, and a lite mode keeps data use low on slow connections.',
                     'fr','Non. Carrera est conçu pour être léger : les pages sont petites, et un mode léger limite la consommation de données sur les connexions lentes.'), 20, true),
 (jsonb_build_object('en','How do I know a job is real?','fr','Comment savoir qu''une offre est réelle ?'),
  jsonb_build_object('en','Employers are verified, listings are screened for scam signals, and any job can be reported. A job may never ask you to pay to apply.',
                     'fr','Les employeurs sont vérifiés, les offres sont analysées pour détecter les arnaques, et chaque offre peut être signalée. Une offre ne peut jamais exiger de paiement pour postuler.'), 30, true),
 (jsonb_build_object('en','Can employers trust my certificates?','fr','Les employeurs peuvent-ils se fier à mes certificats ?'),
  jsonb_build_object('en','Yes. Credentials are digitally signed and anyone can check them through a public verification link or QR code.',
                     'fr','Oui. Les certificats sont signés numériquement et chacun peut les vérifier via un lien public ou un code QR.'), 40, true),
 (jsonb_build_object('en','Which languages are supported?','fr','Quelles langues sont disponibles ?'),
  jsonb_build_object('en','French and English, with more languages planned for other countries.',
                     'fr','Le français et l''anglais, avec d''autres langues prévues pour d''autres pays.'), 50, true);
