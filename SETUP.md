# Mettre CanIDrone en ligne (environ 20 minutes)

## 1. Le site sur GitHub Pages (gratuit)

1. Le dépôt `arnould7/flylegal` contient tout le site.
2. Sur GitHub : **Settings → Pages → Build and deployment** : Source = *Deploy from a branch*, Branch = `main`, dossier `/docs`, puis **Save**.
3. Quelques minutes plus tard, le site est en ligne sur **https://arnould7.github.io/flylegal/**.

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
   - Site URL : `https://arnould7.github.io/flylegal/` ;
   - Redirect URLs : ajoute `https://arnould7.github.io/flylegal/**`.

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
- **Publicité (AdSense) et premium (Stripe)** : à activer après le nom de domaine.
- **Connexion Apple** : demande un compte développeur Apple (environ 99 $ par an).
- **Mentions légales** : la loi française demande d'indiquer l'éditeur du site (nom, contact). À ajouter avant de faire de la pub.
