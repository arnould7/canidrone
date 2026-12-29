# Mettre CanIDrone en ligne (environ 20 minutes)

## 1. Le site sur GitHub Pages (gratuit)

1. Le dépôt `arnould7/canidrone` contient tout le site.
2. Sur GitHub : **Settings → Pages → Build and deployment** : Source = *Deploy from a branch*, Branch = `main`, dossier `/docs`, puis **Save**.
3. Quelques minutes plus tard, le site est en ligne sur **https://canidrone.com/**.

Sans base de données, le site marche déjà en **mode démo** : comptes et spots restent dans le navigateur de chaque visiteur.

## 2. La base de données Supabase (gratuit au démarrage)

1. Crée un compte sur **supabase.com** puis **New project** :
   - Nom : `canidrone` ;
   - Région : **Europe (Paris ou Frankfurt)**, important pour le RGPD ;
   - Mot de passe de base : garde-le dans ton gestionnaire de mots de passe.
2. Une fois le projet prêt : **SQL Editor → New query**. Colle tout le contenu de `supabase/schema.sql`, puis **Run**.
3. **Project Settings → API**, copie :
   - *Project URL* ;
   - la clé *anon public*.

   Donne-les à Claude, ou colle-les toi-même dans `src/config.js`, puis relance `python3 build.py`. La clé *anon* est faite pour être publique : la sécurité vient des règles de la base. **Ne donne jamais la clé `service_role`.**
4. **Authentication → URL Configuration** :
   - Site URL : `https://canidrone.com/` ;
   - Redirect URLs : ajoute `https://canidrone.com/**`.

## 3. La connexion avec Google

1. Va sur **console.cloud.google.com** et crée un projet "CanIDrone".
2. **APIs & Services → OAuth consent screen** :
   - type *External* ;
   - nom de l'app : CanIDrone ;
   - ton e-mail en contact.
3. **Credentials → Create credentials → OAuth client ID** :
   - type *Web application* ;
   - dans *Authorized redirect URIs*, colle l'URL de callback que Supabase affiche dans **Authentication → Providers → Google** (elle ressemble à `https://xxxx.supabase.co/auth/v1/callback`).
4. Copie le *Client ID* et le *Client secret* dans **Supabase → Authentication → Providers → Google**, active-le, puis Save.

## 4. Plus tard

- **Nom de domaine** : une fois acheté, ajoute-le dans GitHub Pages (*Custom domain*), puis mets à jour `site.base_url` dans `data/countries.json` et les URL dans Supabase.
- **Premium (Stripe)** : plus tard.
- **Connexion Apple** : demande un compte développeur Apple (environ 99 $ par an).

## 5. Publicité (Google AdSense)

Tout est prêt dans le site, mais éteint (`ads: false` dans `src/config.js`). Dans cet ordre, sur <https://adsense.google.com> avec le compte CanIDrone :

1. **Sites → canidrone.com** : valider la propriété avec « Extrait ads.txt » (le fichier est déjà en ligne), puis « Demander un examen ». Attendre l'état « Prêt ».
2. **Confidentialité et messages → Réglementations européennes** : créer et publier le message pour canidrone.com, avec l'adresse `https://canidrone.com/privacy.html`. Choisir un message avec « Refuser » aussi visible que « Accepter ». Obligatoire avant d'allumer les pubs : c'est lui qui demande l'accord des visiteurs en Europe.
3. **Annonces → Par bloc d'annonces → Annonces display** : créer un seul bloc et copier son numéro à 10 chiffres (`data-ad-slot`). Le site choisit lui-même la taille.
4. **Annonces automatiques** : les laisser désactivées. Sinon Google ajoute ses propres pubs, dont des plein écran.
5. Dans `src/config.js` : mettre le numéro dans `adSlot`, passer `ads` à `true`, puis lancer `python3 build.py` et publier.

Ne jamais cliquer sur ses propres pubs, même pour tester : Google ferme les comptes pour ça.

## 6. Google Search Console

Compte canidrone@gmail.com, propriété `https://canidrone.com/`. La preuve est le fichier `google22a15457240a5521.html`, écrit par `build.py` : ne jamais l'enlever, sinon Google retire l'accès. Plan du site à envoyer : `sitemap.xml`.

## 7. Visites, changements de règles, carte

- **Visites** : `src/visit.js` ajoute 1 dans la table `visits` de Supabase (migration `visit_counter`). Des totaux seulement, sans cookie ni adresse IP. À voir dans l'espace admin, « Tableau de bord ». Un lien partagé avec `?via=tiktok` compte comme venant de TikTok (lettres minuscules, chiffres et tirets).
- **Règles qui viennent de changer** : `data/changes.json`, la plus récente en premier. Le texte est celui de la fiche du pays (`at`), donc corriger la fiche d'abord. Titres à traduire dans `i18n/raw/`.
- **Date « Vérifié le »** : à chaque correction ou relecture d'un pays, mettre le jour de la relecture dans son `checked` (`data/countries.json`). C'est cette date qui s'affiche sur la fiche et dans « Les dernières vérifications » de la page d'accueil. Ne la changer que si les sources ont vraiment été relues. Avant de publier : `python3 tools/check_dates.py` signale un pays modifié dont la date n'a pas bougé.
- **Compagnies aériennes** : une page par compagnie de `data/airlines.json` dont la cabine et la soute sont connues.
- **Carte pour les autres sites** : `embed.html` (petite carte) et `drone-laws-map.html` (code à copier, image). Après un changement de couleur d'un pays : `python3 tools/make_press_map.py`, puis `python3 build.py`.

## 8. Compteur de visiteurs et alertes par e-mail (à faire une fois, à la publication)

1. Base de données : lancer la fin de `supabase/schema.sql` (« Email when a rule changes », « Visitors, steps and origins »), puis les tâches « Every day » avec l'adresse du projet.
2. Supabase → Edge Functions : publier `rule-alerts` (sans vérification de jeton : elle n'envoie que ce que la base a prévu, une fois par jour au plus).
3. Resend → API Keys : créer une clé « Sending access » limitée à canidrone.com. Supabase → Edge Functions → Secrets : l'ajouter sous le nom `RESEND_API_KEY`. Ne jamais l'écrire dans le dépôt ni dans une conversation.
4. Dans `src/config.js`, passer `alerts` à `true`, lancer `python3 build.py` et publier : le bouton apparaît.

