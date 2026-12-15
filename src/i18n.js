/* UI strings, English and French. Page language comes from <html lang>. */
window.FL = window.FL || {};
(function () {
  const S = {
    en: {
      where: "Where are you flying?", myDrone: "My drone", otherDrone: "Another drone…", weight: "Drone weight (take-off)",
      cls: "EU class label", clsUnknown: "None / don't know", camera: "Camera?", yes: "Yes", no: "No",
      live: "Where do you live?", liveEU: "EU / EEA / Switzerland", liveUK: "United Kingdom", liveOther: "Elsewhere",
      checklistFor: "Your checklist for", fullDetails: "Full details", rulesFor: "drone rules",
      signedInAs: "Signed in as", addDroneHint: "Save your drones in your account to skip these questions.",
      mapHint: "Hover or tap a country", seeDetails: "See full rules", notVerified: "Not verified yet",
      verdict_easy: "Allowed – everything can be done online before you go", verdict_paperwork: "Allowed – with extra steps (insurance, filming permit or local approval)", verdict_restricted: "Restricted or banned for tourists",
      tier_eu: "European rules – country details not checked yet", tier_basic: "Not checked yet – see the official sources", ready: "You're all set here – your saved registrations are valid", personalLogin: "Log in and add your certificates to see the countries where you're already all set.", personalAddCerts: "Add your certificates (operator number, A1/A3, Flyer ID…) in your account to see where you're already all set.", mapView: "Map view", viewGeneral: "General view", viewMine: "My situation", viewGeneralHelp: "The map as everyone sees it.", viewMineHelp: "Blue = you're already all set, based on the certificates in your account.", legendNote: "Same colours for everyone, whatever country you come from. The checklist below tells you exactly what to do for your drone and your country.",
      legend: "Legend", searchCountry: "Search a country…",
      spotsTitle: "Drone spots", searchPlace: "Search a city or place…", nearMe: "Near me", filters: "Filters", addSpot: "Add a spot",
      topSpots: "Top spots", allTypes: "All types", anyStatus: "Any status", minRating: "Min. rating",
      t_beach: "Beach", t_coast: "Coast & cliffs", t_mountain: "Mountain", t_city: "City", t_lake: "Lake & river", t_forest: "Forest", t_desert: "Desert", t_heritage: "Heritage", t_other: "Other",
      l_allowed: "Flying allowed", l_check: "Check the rules", l_restricted: "Restricted zone",
      likes: "likes", like: "Like", liked: "Liked", fav: "Save", faved: "Saved", report: "Report", comments: "Comments", addComment: "Write a comment…", send: "Send",
      addPhotos: "Add photos", access: "Access", bestTime: "Best time", rating: "Rating", by: "by", sample: "Sample spot (demo)",
      officialMap: "Official zone map", countryRules: "Drone rules:", zoneWarn: "Always check the official zone map before flying: spots shared by users are not a flight permission.",
      placePin: "Tap the map where the spot is, then fill in the form.", title: "Title", type: "Type", description: "Description", legal: "Legal status",
      video: "YouTube or Instagram link", photos: "Photos", publish: "Publish", cancel: "Cancel", needLogin: "Sign in to do this.",
      reported: "Thanks, the spot was reported.", hidden: "Hidden after several reports, awaiting review.", noSpots: "No spot here yet. Be the first to add one!",
      account: "Account", signIn: "Sign in", signUp: "Create account", email: "Email", password: "Password", name: "Name", google: "Continue with Google",
      signOut: "Sign out", profile: "Profile", residence: "Country of residence", save: "Save", saved: "Saved",
      myDrones: "My drones", addDrone: "Add drone", pickModel: "Pick a model…", manual: "Manual entry (FPV, home-built, other)", droneName: "Name",
      certs: "Certificates & IDs", addCert: "Add", certType: "Type", number: "Number", expires: "Expires", expSoon: "expires soon", expired: "expired",
      trips: "My trips", addTrip: "Add trip", from: "From", to: "To", drone: "Drone", checklist: "Checklist",
      favs: "Saved spots", none: "Nothing yet.", delete: "Delete", deleteAccount: "Delete my account and data", confirmDelete: "Delete everything? This cannot be undone.",
      demoBanner: "Demo mode: accounts and spots are stored only in this browser until the database is connected.",
      googleDemo: "Google sign-in works once the database is connected.", errLogin: "Wrong email or password.", errExists: "An account already exists with this email.",
      nav_map: "Rules map", nav_spots: "Spots", nav_account: "Account", nav_about: "About", lang: "Français",
      remoteId: "Remote ID", localRule: "Rule specific to this country", checkMap: "Before each flight, check the map of forbidden zones",
      ins_required: "Insurance (covers damage you could cause): required", ins_recommended: "Insurance (covers damage you could cause): recommended", ins_depends: "Insurance (covers damage you could cause): depends on how you fly", ins_check: "Insurance (covers damage you could cause): check your policy"
    },
    fr: {
      where: "Où volez-vous ?", myDrone: "Mon drone", otherDrone: "Un autre drone…", weight: "Poids du drone (au décollage)",
      cls: "Classe UE", clsUnknown: "Aucune / je ne sais pas", camera: "Caméra ?", yes: "Oui", no: "Non",
      live: "Où habitez-vous ?", liveEU: "UE / EEE / Suisse", liveUK: "Royaume-Uni", liveOther: "Ailleurs",
      checklistFor: "Votre checklist pour", fullDetails: "Tous les détails", rulesFor: "règles drone",
      signedInAs: "Connecté en tant que", addDroneHint: "Enregistrez vos drones dans votre compte pour ne plus répondre à ces questions.",
      mapHint: "Survolez ou touchez un pays", seeDetails: "Voir toutes les règles", notVerified: "Pas encore vérifié",
      verdict_easy: "Autorisé – tout se fait en ligne avant de partir", verdict_paperwork: "Autorisé – avec démarches en plus (assurance, permis de filmer ou autorisation sur place)", verdict_restricted: "Restreint ou interdit aux touristes",
      tier_eu: "Règles UE – détails nationaux pas encore vérifiés", tier_basic: "Pas encore vérifié – voir les sources officielles", ready: "Tu es en règle ici – tes inscriptions enregistrées sont valables", personalLogin: "Connecte-toi et ajoute tes certificats pour voir les pays où tu es déjà en règle.", personalAddCerts: "Ajoute tes certificats (numéro d'exploitant, A1/A3, Flyer ID…) dans ton compte pour voir où tu es déjà en règle.", mapView: "Affichage de la carte", viewGeneral: "Vue générale", viewMine: "Ma situation", viewGeneralHelp: "La carte telle que tout le monde la voit.", viewMineHelp: "En bleu : là où tu es déjà en règle, d'après les certificats de ton compte.", legendNote: "Mêmes couleurs pour tout le monde, quel que soit ton pays d'origine. La checklist en dessous te dit exactement quoi faire selon ton drone et ton pays.",
      legend: "Légende", searchCountry: "Chercher un pays…",
      spotsTitle: "Spots drone", searchPlace: "Chercher une ville ou un lieu…", nearMe: "Autour de moi", filters: "Filtres", addSpot: "Ajouter un spot",
      topSpots: "Meilleurs spots", allTypes: "Tous les types", anyStatus: "Tous statuts", minRating: "Note min.",
      t_beach: "Plage", t_coast: "Côte & falaises", t_mountain: "Montagne", t_city: "Ville", t_lake: "Lac & rivière", t_forest: "Forêt", t_desert: "Désert", t_heritage: "Patrimoine", t_other: "Autre",
      l_allowed: "Vol autorisé", l_check: "Vérifier les règles", l_restricted: "Zone restreinte",
      likes: "j'aime", like: "J'aime", liked: "Aimé", fav: "Enregistrer", faved: "Enregistré", report: "Signaler", comments: "Commentaires", addComment: "Écrire un commentaire…", send: "Envoyer",
      addPhotos: "Ajouter des photos", access: "Accès", bestTime: "Meilleur moment", rating: "Note", by: "par", sample: "Spot d'exemple (démo)",
      officialMap: "Carte officielle des zones", countryRules: "Règles drone :", zoneWarn: "Vérifiez toujours la carte officielle des zones avant de voler : un spot partagé n'est pas une autorisation de vol.",
      placePin: "Touchez la carte à l'endroit du spot, puis remplissez le formulaire.", title: "Titre", type: "Type", description: "Description", legal: "Statut légal",
      video: "Lien YouTube ou Instagram", photos: "Photos", publish: "Publier", cancel: "Annuler", needLogin: "Connectez-vous pour faire ça.",
      reported: "Merci, le spot a été signalé.", hidden: "Masqué après plusieurs signalements, en attente de vérification.", noSpots: "Pas encore de spot ici. Soyez le premier à en ajouter un !",
      account: "Compte", signIn: "Se connecter", signUp: "Créer un compte", email: "E-mail", password: "Mot de passe", name: "Nom", google: "Continuer avec Google",
      signOut: "Se déconnecter", profile: "Profil", residence: "Pays de résidence", save: "Enregistrer", saved: "Enregistré",
      myDrones: "Mes drones", addDrone: "Ajouter un drone", pickModel: "Choisir un modèle…", manual: "Saisie manuelle (FPV, fait maison, autre)", droneName: "Nom",
      certs: "Certificats & identifiants", addCert: "Ajouter", certType: "Type", number: "Numéro", expires: "Expire le", expSoon: "expire bientôt", expired: "expiré",
      trips: "Mes voyages", addTrip: "Ajouter un voyage", from: "Du", to: "Au", drone: "Drone", checklist: "Checklist",
      favs: "Spots enregistrés", none: "Rien pour l'instant.", delete: "Supprimer", deleteAccount: "Supprimer mon compte et mes données", confirmDelete: "Tout supprimer ? C'est irréversible.",
      demoBanner: "Mode démo : comptes et spots sont stockés uniquement dans ce navigateur, en attendant la connexion de la base de données.",
      googleDemo: "La connexion Google marchera une fois la base de données connectée.", errLogin: "E-mail ou mot de passe incorrect.", errExists: "Un compte existe déjà avec cet e-mail.",
      nav_map: "Carte des règles", nav_spots: "Spots", nav_account: "Compte", nav_about: "À propos", lang: "English",
      remoteId: "Remote ID", localRule: "Règle propre à ce pays", checkMap: "Avant chaque vol, regardez la carte des zones interdites",
      ins_required: "Assurance (couvre les dégâts que vous pourriez causer) : obligatoire", ins_recommended: "Assurance (couvre les dégâts que vous pourriez causer) : recommandée", ins_depends: "Assurance (couvre les dégâts que vous pourriez causer) : dépend de votre façon de voler", ins_check: "Assurance (couvre les dégâts que vous pourriez causer) : vérifiez votre contrat"
    }
  };
  const lang = (document.documentElement.lang || "en").slice(0, 2) === "fr" ? "fr" : "en";
  FL.lang = lang;
  FL.t = k => (S[lang][k] ?? S.en[k] ?? k);
  FL.L = o => (o == null ? "" : typeof o === "string" ? o : (o[lang] ?? o.en ?? ""));
  // Marks every field of a form: red * when required (or data-req), "(optional)" otherwise. Adds a "* required" legend.
  FL.markFields = (root) => {
    root.querySelectorAll("form.auth-form, form.inline, form.spot-form").forEach(form => {
      let anyReq = false;
      form.querySelectorAll("label").forEach(label => {
        if (label.querySelector(".req, .opt") || label.hasAttribute("data-nomark")) return;
        const c = label.querySelector("input, select, textarea"); if (!c) return;
        const req = c.required || c.hasAttribute("data-req");
        const m = document.createElement("span");
        if (req) { anyReq = true; m.className = "req"; m.textContent = " *"; m.setAttribute("aria-hidden", "true"); }
        else { m.className = "opt"; m.textContent = lang === "fr" ? " (facultatif)" : " (optional)"; }
        // keep the label text and its marker on one line: wrap everything before the field in one span
        const head = document.createElement("span"); head.className = "lbl";
        while (label.firstChild && label.firstChild !== c && !label.firstChild.contains?.(c)) head.appendChild(label.firstChild);
        head.appendChild(m); label.insertBefore(head, label.firstChild);
      });
      if (anyReq && !form.querySelector(".req-legend") && !(form.previousElementSibling && form.previousElementSibling.classList.contains("req-legend"))) {
        const p = document.createElement("p"); p.className = "req-legend";
        p.innerHTML = `<span class="req">*</span> ${lang === "fr" ? "obligatoire" : "required"}`;
        if (form.classList.contains("inline")) form.parentNode.insertBefore(p, form); // keep it out of the field grid
        else form.insertBefore(p, form.firstChild);
      }
    });
  };
  FL.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  FL.root = document.documentElement.dataset.root || "";      // relative path to site root
  FL.langRoot = document.documentElement.dataset.langroot || ""; // relative path to this language's root
})();
