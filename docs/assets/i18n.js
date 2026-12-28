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
      verdict_easy: "Allowed, all online", verdict_paperwork: "Allowed, extra steps", verdict_restricted: "Restricted or banned", verdict_unclear: "Rules unclear",
      tier_eu: "European rules – country details not checked yet", tier_basic: "Not checked yet – see the official sources", ready: "You're all set here – your saved registrations are valid", personalLogin: "Log in and add your certificates to see the countries where you're already all set.", personalAddCerts: "Add your certificates (operator number, A1/A3, Flyer ID…) in your account to see where you're already all set.", mapView: "Map view", viewGeneral: "General view", viewMine: "My situation", viewGeneralHelp: "The map as everyone sees it.", viewMineHelp: "Blue = you're already all set, based on the certificates in your account.", legendNote: "Same colours for everyone, whatever country you come from. The checklist below tells you exactly what to do for your drone and your country.",
      legend: "Legend", searchCountry: "Search a country…", globe: "Globe", flatMap: "Flat map", pReady: "Nothing to do – you're all set", pStop: "Banned or very restricted for tourists", pTodo1: "1 thing left to do for you", pTodoN: "{n} things left to do for you", pLegReady: "No paperwork", pLegFew: "Allowed, all online", pLegSteps: "Allowed, extra steps", pLegStop: "Restricted or banned", pLegAsk: "Rules unclear", pHintCerts: "Add your certificates (operator number, A1/A3, Flyer ID…) in your account so the map knows what you already have.", pHintDrones: "Add your drones in your account to pick them here.", pHint: "Based on this drone, the certificates in your account and your country of residence.", pDrone: "For my drone:", models: "Models",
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
      forgot: "Forgot your password?", forgotTitle: "Choose a new password", forgotHelp: "Enter your email: we'll send you a link to choose a new password.", sendLink: "Send the link", linkSent: "If an account exists with this email, a link is on its way. Check your spam folder too.", back: "Back", checkMail: "Check your inbox", checkMailTxt: "We sent a confirmation link to this address. Click it to activate your account, then sign in.", resend: "Send the email again", resent: "Email sent again.", errUnconfirmed: "Your email isn't confirmed yet: click the link we sent you.", errWeak: "Password too weak: use at least 8 characters, mixing letters and numbers.", errRate: "Too many attempts. Wait a few minutes and try again.", errBadEmail: "We can't send an email to this address. Check it or use another one.", errSame: "That's already your password.", errDemo: "Not available in demo mode.", errGeneric: "Something went wrong. Try again in a moment.", errMatch: "The two passwords don't match.", newPw: "New password", newPw2: "Repeat the new password", pwChanged: "Password changed.", security: "Sign-in & security", newEmail: "New email", changeEmail: "Change email", changePw: "Change password", emailPending: "Waiting for confirmation. Click the link sent to:", emailSentNew: "Almost done: click the link we sent to your new address (and to your old one if asked).", confirmedOk: "Your email is confirmed. Welcome to CanIDrone!", emailChanged: "Your email address has been updated.", googleUser: "You sign in with Google. You can also set a password to sign in with your email.", setPw: "Set a password", spamTip: "Nothing received? Check your spam folder.",
      proUnlock: "Coming soon: discover Premium", proPreview: "Try the preview (demo mode)", proActive: "Premium active", proPreviewOn: "Premium preview (demo mode)", proPreviewOff: "Stop the preview", proUntil: "Until", proPlan_pass: "Trip Pass", proPlan_year: "Yearly", proPlan_founder: "Yearly, founder price", proPlan_gift: "Offered", proGet: "Premium: coming soon", proPitch: "Alerts, trip file, holiday planner, flight logbook and more. From €4.99.", mySub: "My subscription", proPreviewTxt: "Everything Premium is unlocked in this browser so you can try it. Nothing is paid.", logbook: "Flight logbook", lbIntro: "Note every flight: date, place, drone and duration.", lbDate: "Date", lbPlace: "Place", lbMinutes: "Duration (minutes)", lbNotes: "Notes", lbAdd: "Add flight", lbFlights: "flights", lbHours: "flight time", lbCountries: "countries", lbExport: "Export (CSV)", lbEmpty: "No flight yet.", lbLockTxt: "Keep track of your flights, countries and flight hours, and export them.", plDrone: "Your drone", plRegion: "Region", rg_all: "All", rg_eu: "Europe", rg_me: "Middle East", rg_as: "Asia", rg_af: "Africa", rg_na: "North America & Caribbean", rg_sa: "South America", rg_oc: "Oceania", plShowStop: "Show countries where it's banned", plCerts: "Counted with the certificates saved in your account.", plNoCerts: "Sign in and save your certificates: countries where you're already covered move to the top.", plLockT: "See every destination", plLockTxt: "Premium shows every country, ranked for your drone and your papers.", plCount: "countries", plSee: "Rules", wxPro: "Drone weather, next 12 hours", wxHour: "Hour", wxAlt: "Wind at 120 m", wxGust: "Gusts", wxRain: "Rain", wxKp: "Solar activity (Kp)", wxKpOk: "normal, GPS fine", wxKpBad: "high, GPS may be less accurate", wxGood: "Good", wxLimit: "Careful", wxBad: "Avoid", wxNote: "For a small drone, which handles about 38 km/h of wind. Bigger drones handle a bit more.", wxLockTxt: "Wind at altitude, gusts, rain and GPS conditions hour by hour.", csBtn: "Customs & police sheet", csLockTxt: "A sheet to show customs or police, in the local language: your drone, its weight and your papers.", csFor: "Sheet for", csLang: "Language of the sheet", csPrint: "Print / save as PDF", csYourName: "Your name", csTip: "Print it or keep it on your phone. It doesn't replace the steps of the checklist.", dsBtn: "Complete trip file (PDF)", dsLockTxt: "Your whole trip in one PDF: the checklist of each country, the customs sheets and the battery rules.", dsCover: "Drone trip file", dsMade: "Made with CanIDrone on", dsCountries: "Countries", dsDrone: "Drone", lbCountry: "Country", alAirline: "Your airline", alPick: "Choose your airline", alCabin: "Drone in the cabin", alHold: "Drone in the hold", alYes: "Allowed", alNo: "Not allowed", alNoBat: "Only without its battery", alUnk: "Not specified: general rules apply", alSpare: "Spare batteries up to 100 Wh", alMax: "{n} maximum", alPersonal: "No set number: personal use (IATA: 20 maximum)", alBig: "Batteries from 100 to 160 Wh", alApproval: "airline approval needed", alNoBig: "not accepted", alOfficial: "Official page", alChecked: "Checked on", alTooMany: "Too many batteries for this airline: {n} spare batteries maximum.", fl_cabin_size: "The drone must fit within cabin bag size.", fl_approval_7d: "Ask for approval at least 7 days before departure.", fl_approval_booking: "Declare batteries over 100 Wh when you book.", fl_approval_checkin: "Batteries over 100 Wh are declared at check-in.", fl_declare_model: "Email the airline your drone model and its specs before the flight.", fl_hold_remove_20: "In the hold, take out any battery over 20 Wh and keep it in the cabin.", fl_un383: "Batteries must be UN 38.3 tested (the case for brand-name batteries).", fl_no_charge: "No charging or using batteries on board.", fl_pb_counts: "Power banks count in the same limit.", fl_no_over_100: "Batteries over 100 Wh are not accepted.", fl_venezuela: "Drones are forbidden on flights to Venezuela.", fl_max15: "15 electronic devices maximum per passenger.", fl_pb2: "Power banks: 2 maximum.", fl_hold_fee: "If it doesn't fit in the cabin, the drone goes in the hold as paid baggage, with the batteries packed apart.", pNeedAcc: "To see the map for your drone and your certificates, create a free account.", pNeedInfo: "Your account is empty: add your drone and your certificates so the map shows your real situation.", pFill: "Complete my account", hrUseLoc: "Use my location", hrOrTap: "or tap the map where you want to fly", hrLocErr: "We couldn't get your location. Tap the map instead.", hrCountry: "Rules here for your drone", hrNoCountry: "We couldn't tell which country this is.", hrAirport: "Nearest airport", hrApNear: "Very close to an airport: flying is almost always forbidden here without permission.", hrApMid: "Quite close to an airport: many countries restrict this area. Check the official map.", hrApFar: "No large airport within {n} km.", hrApNote: "Small airfields, heliports, military sites and parks are not shown here: always check the official zone map.", hrWeather: "Weather now", hrLight: "Light for photos", hrPick: "Choose a place to see the result.", hrLockT: "Can I fly here?", hrLockTxt: "Rules for your drone, nearest airport, weather and light, at the exact place where you are.", snRise: "Sunrise", snSet: "Sunset", snGoldAm: "Morning golden hour", snGoldPm: "Evening golden hour", snBlue: "Evening blue hour", snNote: "Local time at this place. Golden hour: soft, warm light, the best for photos.", snLockTxt: "Sunrise, sunset, golden hour and blue hour for this spot, on the day you choose.", btBtn: "Batteries on the plane", btWh: "Capacity of one battery (Wh)", btHelp: "It's printed on the battery. If you only see mAh and V: mAh × V ÷ 1000.", btMah: "or mAh", btV: "and volts (V)", btCount: "Batteries you take (including the one in the drone)", btOkT: "Allowed in the cabin, no airline approval needed", btOkX: "All batteries in the cabin, never in the hold. Easiest: take the battery out of the drone. Cover the terminals of each spare battery (original box, pouch or tape): rarely checked, but required. Up to 20 spare batteries under the IATA rules; some airlines allow fewer.", btMidT: "Airline approval needed before the flight", btMidX: "Ask your airline before you leave. Maximum 2 spare batteries, in the cabin only, terminals covered.", btBadT: "Not allowed on a passenger plane", btBadX: "Batteries over 160 Wh can't travel with you. Ship them as dangerous goods or rent batteries on site.", btMany: "Over 20 spare batteries: that's more than the IATA rules allow. Check with your airline before the trip.", btSrc: "Rules followed by most airlines (IATA). Some airlines are stricter: check yours too.", btEnter: "Enter the capacity of your battery.", btLockTxt: "Check in seconds whether your drone batteries can fly with you, and how many.",
      nav_map: "Rules map", nav_spots: "Spots", nav_account: "Account", nav_about: "About", lang: "Français",
      remoteId: "Remote ID", localRule: "Rule specific to this country", checkMap: "Before each flight, check the map of forbidden zones",
      ins_required: "Insurance (covers damage you could cause): required", ins_recommended: "Insurance (covers damage you could cause): recommended", ins_depends: "Insurance (covers damage you could cause): depends on how you fly", ins_check: "Insurance (covers damage you could cause): check your policy"
    },
    fr: {
      where: "Où voles-tu ?", myDrone: "Mon drone", otherDrone: "Un autre drone…", weight: "Poids du drone (au décollage)",
      cls: "Classe UE", clsUnknown: "Aucune / je ne sais pas", camera: "Caméra ?", yes: "Oui", no: "Non",
      live: "Où habites-tu ?", liveEU: "UE / EEE / Suisse", liveUK: "Royaume-Uni", liveOther: "Ailleurs",
      checklistFor: "Ta checklist pour", fullDetails: "Tous les détails", rulesFor: "règles drone",
      signedInAs: "Connecté en tant que", addDroneHint: "Enregistre tes drones dans ton compte pour ne plus répondre à ces questions.",
      mapHint: "Survole ou touche un pays", seeDetails: "Voir toutes les règles", notVerified: "Pas encore vérifié",
      verdict_easy: "Autorisé, tout en ligne", verdict_paperwork: "Autorisé, avec démarches", verdict_restricted: "Restreint ou interdit", verdict_unclear: "Règles pas claires",
      tier_eu: "Règles UE – détails nationaux pas encore vérifiés", tier_basic: "Pas encore vérifié – voir les sources officielles", ready: "Tu es en règle ici – tes inscriptions enregistrées sont valables", personalLogin: "Connecte-toi et ajoute tes certificats pour voir les pays où tu es déjà en règle.", personalAddCerts: "Ajoute tes certificats (numéro d'exploitant, A1/A3, Flyer ID…) dans ton compte pour voir où tu es déjà en règle.", mapView: "Affichage de la carte", viewGeneral: "Vue générale", viewMine: "Ma situation", viewGeneralHelp: "La carte telle que tout le monde la voit.", viewMineHelp: "En bleu : là où tu es déjà en règle, d'après les certificats de ton compte.", legendNote: "Mêmes couleurs pour tout le monde, quel que soit ton pays d'origine. La checklist en dessous te dit exactement quoi faire selon ton drone et ton pays.",
      legend: "Légende", searchCountry: "Chercher un pays…", globe: "Globe", flatMap: "Carte plate", pReady: "Rien à faire – tu es en règle", pStop: "Interdit ou très restreint aux touristes", pTodo1: "1 démarche à faire pour toi", pTodoN: "{n} démarches à faire pour toi", pLegReady: "Aucune démarche", pLegFew: "Autorisé, tout en ligne", pLegSteps: "Autorisé, avec démarches", pLegStop: "Restreint ou interdit", pLegAsk: "Règles pas claires", pHintCerts: "Ajoute tes certificats (numéro d'exploitant, A1/A3, Flyer ID…) dans ton compte pour que la carte sache ce que tu as déjà.", pHintDrones: "Ajoute tes drones dans ton compte pour les choisir ici.", pHint: "D'après ce drone, les certificats de ton compte et ton pays de résidence.", pDrone: "Pour mon drone :", models: "Modèles",
      spotsTitle: "Spots drone", searchPlace: "Chercher une ville ou un lieu…", nearMe: "Autour de moi", filters: "Filtres", addSpot: "Ajouter un spot",
      topSpots: "Meilleurs spots", allTypes: "Tous les types", anyStatus: "Tous statuts", minRating: "Note min.",
      t_beach: "Plage", t_coast: "Côte & falaises", t_mountain: "Montagne", t_city: "Ville", t_lake: "Lac & rivière", t_forest: "Forêt", t_desert: "Désert", t_heritage: "Patrimoine", t_other: "Autre",
      l_allowed: "Vol autorisé", l_check: "Vérifier les règles", l_restricted: "Zone restreinte",
      likes: "j'aime", like: "J'aime", liked: "Aimé", fav: "Enregistrer", faved: "Enregistré", report: "Signaler", comments: "Commentaires", addComment: "Écrire un commentaire…", send: "Envoyer",
      addPhotos: "Ajouter des photos", access: "Accès", bestTime: "Meilleur moment", rating: "Note", by: "par", sample: "Spot d'exemple (démo)",
      officialMap: "Carte officielle des zones", countryRules: "Règles drone :", zoneWarn: "Vérifie toujours la carte officielle des zones avant de voler : un spot partagé n'est pas une autorisation de vol.",
      placePin: "Touche la carte à l'endroit du spot, puis remplis le formulaire.", title: "Titre", type: "Type", description: "Description", legal: "Statut légal",
      video: "Lien YouTube ou Instagram", photos: "Photos", publish: "Publier", cancel: "Annuler", needLogin: "Connecte-toi pour faire ça.",
      reported: "Merci, le spot a été signalé.", hidden: "Masqué après plusieurs signalements, en attente de vérification.", noSpots: "Pas encore de spot ici. Sois le premier à en ajouter un !",
      account: "Compte", signIn: "Se connecter", signUp: "Créer un compte", email: "E-mail", password: "Mot de passe", name: "Nom", google: "Continuer avec Google",
      signOut: "Se déconnecter", profile: "Profil", residence: "Pays de résidence", save: "Enregistrer", saved: "Enregistré",
      myDrones: "Mes drones", addDrone: "Ajouter un drone", pickModel: "Choisir un modèle…", manual: "Saisie manuelle (FPV, fait maison, autre)", droneName: "Nom",
      certs: "Certificats & identifiants", addCert: "Ajouter", certType: "Type", number: "Numéro", expires: "Expire le", expSoon: "expire bientôt", expired: "expiré",
      trips: "Mes voyages", addTrip: "Ajouter un voyage", from: "Du", to: "Au", drone: "Drone", checklist: "Checklist",
      favs: "Spots enregistrés", none: "Rien pour l'instant.", delete: "Supprimer", deleteAccount: "Supprimer mon compte et mes données", confirmDelete: "Tout supprimer ? C'est irréversible.",
      demoBanner: "Mode démo : comptes et spots sont stockés uniquement dans ce navigateur, en attendant la connexion de la base de données.",
      googleDemo: "La connexion Google marchera une fois la base de données connectée.", errLogin: "E-mail ou mot de passe incorrect.", errExists: "Un compte existe déjà avec cet e-mail.",
      forgot: "Mot de passe oublié ?", forgotTitle: "Choisir un nouveau mot de passe", forgotHelp: "Entre ton e-mail : on t'envoie un lien pour choisir un nouveau mot de passe.", sendLink: "Envoyer le lien", linkSent: "Si un compte existe avec cet e-mail, un lien vient de partir. Regarde aussi dans tes spams.", back: "Retour", checkMail: "Vérifie ta boîte mail", checkMailTxt: "On a envoyé un lien de confirmation à cette adresse. Clique dessus pour activer ton compte, puis connecte-toi.", resend: "Renvoyer l'e-mail", resent: "E-mail renvoyé.", errUnconfirmed: "Ton e-mail n'est pas encore confirmé : clique sur le lien qu'on t'a envoyé.", errWeak: "Mot de passe trop faible : au moins 8 caractères, avec des lettres et des chiffres.", errRate: "Trop d'essais. Attends quelques minutes et réessaie.", errBadEmail: "Impossible d'envoyer un e-mail à cette adresse. Vérifie-la ou utilise-en une autre.", errSame: "C'est déjà ton mot de passe.", errDemo: "Pas disponible en mode démo.", errGeneric: "Un problème est survenu. Réessaie dans un instant.", errMatch: "Les deux mots de passe ne sont pas identiques.", newPw: "Nouveau mot de passe", newPw2: "Répète le nouveau mot de passe", pwChanged: "Mot de passe changé.", security: "Connexion et sécurité", newEmail: "Nouvel e-mail", changeEmail: "Changer d'e-mail", changePw: "Changer le mot de passe", emailPending: "En attente de confirmation – clique sur le lien envoyé à :", emailSentNew: "Presque fini : clique sur le lien envoyé à ta nouvelle adresse (et à l'ancienne si on te le demande).", confirmedOk: "Ton e-mail est confirmé – bienvenue sur CanIDrone !", emailChanged: "Ton adresse e-mail a été mise à jour.", googleUser: "Tu te connectes avec Google. Tu peux aussi définir un mot de passe pour te connecter avec ton e-mail.", setPw: "Définir un mot de passe", spamTip: "Rien reçu ? Regarde dans tes spams.",
      proUnlock: "Bientôt : découvrir le Premium", proPreview: "Voir l'aperçu (mode démo)", proActive: "Premium actif", proPreviewOn: "Aperçu Premium (mode démo)", proPreviewOff: "Arrêter l'aperçu", proUntil: "Jusqu'au", proPlan_pass: "Pass Voyage", proPlan_year: "Annuel", proPlan_founder: "Annuel, prix fondateur", proPlan_gift: "Offert", proGet: "Premium : bientôt", proPitch: "Alertes, dossier de voyage, planificateur de vacances, carnet de vol et plus. Dès 4,99 €.", mySub: "Mon abonnement", proPreviewTxt: "Tout le Premium est débloqué dans ce navigateur pour que tu puisses l'essayer. Rien n'est payé.", logbook: "Carnet de vol", lbIntro: "Note chaque vol : date, lieu, drone et durée.", lbDate: "Date", lbPlace: "Lieu", lbMinutes: "Durée (minutes)", lbNotes: "Notes", lbAdd: "Ajouter le vol", lbFlights: "vols", lbHours: "temps de vol", lbCountries: "pays", lbExport: "Exporter (CSV)", lbEmpty: "Aucun vol pour l'instant.", lbLockTxt: "Garde la trace de tes vols, de tes pays et de tes heures de vol, et exporte-les.", plDrone: "Ton drone", plRegion: "Région", rg_all: "Tous", rg_eu: "Europe", rg_me: "Moyen-Orient", rg_as: "Asie", rg_af: "Afrique", rg_na: "Amérique du Nord et Caraïbes", rg_sa: "Amérique du Sud", rg_oc: "Océanie", plShowStop: "Afficher les pays où c'est interdit", plCerts: "Calculé avec les certificats enregistrés dans ton compte.", plNoCerts: "Connecte-toi et enregistre tes certificats : les pays où tu es déjà en règle passent en premier.", plLockT: "Voir toutes les destinations", plLockTxt: "Le Premium montre tous les pays, classés selon ton drone et tes papiers.", plCount: "pays", plSee: "Règles", wxPro: "Météo drone, 12 prochaines heures", wxHour: "Heure", wxAlt: "Vent à 120 m", wxGust: "Rafales", wxRain: "Pluie", wxKp: "Activité solaire (Kp)", wxKpOk: "normale, GPS sans souci", wxKpBad: "forte, GPS parfois moins précis", wxGood: "Bon", wxLimit: "Limite", wxBad: "À éviter", wxNote: "Pour un petit drone, qui encaisse environ 38 km/h de vent. Les plus gros en supportent un peu plus.", wxLockTxt: "Vent en altitude, rafales, pluie et conditions GPS heure par heure.", csBtn: "Fiche douane et police", csLockTxt: "Une fiche à montrer à la douane ou à la police, dans la langue du pays : ton drone, son poids et tes papiers.", csFor: "Fiche pour", csLang: "Langue de la fiche", csPrint: "Imprimer / enregistrer en PDF", csYourName: "Ton nom", csTip: "Imprime-la ou garde-la sur ton téléphone. Elle ne remplace pas les démarches de la checklist.", dsBtn: "Dossier de voyage complet (PDF)", dsLockTxt: "Tout ton voyage dans un seul PDF : la checklist de chaque pays, les fiches douane et les règles batteries.", dsCover: "Dossier de voyage drone", dsMade: "Fait avec CanIDrone le", dsCountries: "Pays", dsDrone: "Drone", lbCountry: "Pays", alAirline: "Ta compagnie aérienne", alPick: "Choisis ta compagnie", alCabin: "Drone en cabine", alHold: "Drone en soute", alYes: "Autorisé", alNo: "Interdit", alNoBat: "Seulement sans sa batterie", alUnk: "Pas précisé : règles générales", alSpare: "Batteries de rechange jusqu'à 100 Wh", alMax: "{n} maximum", alPersonal: "Pas de nombre fixé : usage personnel (IATA : 20 maximum)", alBig: "Batteries de 100 à 160 Wh", alApproval: "accord de la compagnie obligatoire", alNoBig: "refusées", alOfficial: "Page officielle", alChecked: "Vérifié le", alTooMany: "Trop de batteries pour cette compagnie : {n} batteries de rechange maximum.", fl_cabin_size: "Le drone doit tenir dans les dimensions du bagage cabine.", fl_approval_7d: "Demande l'accord au moins 7 jours avant le départ.", fl_approval_booking: "Déclare les batteries de plus de 100 Wh dès la réservation.", fl_approval_checkin: "Les batteries de plus de 100 Wh se déclarent à l'enregistrement.", fl_declare_model: "Envoie par e-mail à la compagnie le modèle et les caractéristiques de ton drone avant le vol.", fl_hold_remove_20: "En soute, retire toute batterie de plus de 20 Wh et garde-la en cabine.", fl_un383: "Les batteries doivent être testées UN 38.3 (c'est le cas des batteries de marque).", fl_no_charge: "Interdit de charger ou d'utiliser les batteries à bord.", fl_pb_counts: "Les batteries externes (power banks) comptent dans la même limite.", fl_no_over_100: "Les batteries de plus de 100 Wh ne sont pas acceptées.", fl_venezuela: "Drones interdits sur les vols vers le Venezuela.", fl_max15: "15 appareils électroniques maximum par passager.", fl_pb2: "Batteries externes : 2 maximum.", fl_hold_fee: "S'il ne tient pas en cabine, le drone part en soute en bagage payant, batteries emballées à part.", pNeedAcc: "Pour voir la carte selon ton drone et tes certificats, crée un compte gratuit.", pNeedInfo: "Ton compte est vide : ajoute ton drone et tes certificats pour que la carte montre ta vraie situation.", pFill: "Compléter mon compte", hrUseLoc: "Utiliser ma position", hrOrTap: "ou touche la carte là où tu veux voler", hrLocErr: "Impossible d'avoir ta position. Touche la carte à la place.", hrCountry: "Les règles ici pour ton drone", hrNoCountry: "Impossible de savoir dans quel pays c'est.", hrAirport: "Aéroport le plus proche", hrApNear: "Très près d'un aéroport : voler ici est presque toujours interdit sans autorisation.", hrApMid: "Assez près d'un aéroport : beaucoup de pays limitent cette zone. Vérifie la carte officielle.", hrApFar: "Pas de grand aéroport à moins de {n} km.", hrApNote: "Les petits aérodromes, héliports, sites militaires et parcs n'apparaissent pas ici : vérifie toujours la carte officielle des zones.", hrWeather: "Météo maintenant", hrLight: "Lumière pour les photos", hrPick: "Choisis un endroit pour voir le résultat.", hrLockT: "Puis-je voler ici ?", hrLockTxt: "Les règles pour ton drone, l'aéroport le plus proche, la météo et la lumière, à l'endroit exact où tu es.", snRise: "Lever du soleil", snSet: "Coucher du soleil", snGoldAm: "Heure dorée du matin", snGoldPm: "Heure dorée du soir", snBlue: "Heure bleue du soir", snNote: "Heure locale sur place. Heure dorée : lumière douce et chaude, la meilleure pour les photos.", snLockTxt: "Lever, coucher, heure dorée et heure bleue sur ce spot, le jour que tu choisis.", btBtn: "Batteries en avion", btWh: "Capacité d'une batterie (Wh)", btHelp: "C'est écrit sur la batterie. Si tu ne vois que des mAh et des V : mAh × V ÷ 1000.", btMah: "ou mAh", btV: "et volts (V)", btCount: "Batteries que tu emportes (avec celle du drone)", btOkT: "Autorisé en cabine, sans accord de la compagnie", btOkX: "Toutes les batteries en cabine, jamais en soute. Le plus simple : retire la batterie du drone. Protège les contacts de chaque batterie de rechange (boîte d'origine, pochette ou scotch) : rarement contrôlé, mais obligatoire. Jusqu'à 20 batteries de rechange selon les règles IATA ; certaines compagnies en autorisent moins.", btMidT: "Accord de la compagnie obligatoire avant le vol", btMidX: "Demande à ta compagnie avant de partir. 2 batteries de rechange maximum, en cabine uniquement, bornes protégées.", btBadT: "Interdit dans un avion de passagers", btBadX: "Les batteries de plus de 160 Wh ne peuvent pas voyager avec toi. Envoie-les en marchandise dangereuse ou loue des batteries sur place.", btMany: "Plus de 20 batteries de rechange : c'est plus que ce que permettent les règles IATA. Vérifie avec ta compagnie avant le voyage.", btSrc: "Règles suivies par la plupart des compagnies (IATA). Certaines sont plus strictes : vérifie aussi la tienne.", btEnter: "Entre la capacité de ta batterie.", btLockTxt: "Vérifie en quelques secondes si les batteries de ton drone peuvent voyager avec toi, et combien.",
      nav_map: "Carte des règles", nav_spots: "Spots", nav_account: "Compte", nav_about: "À propos", lang: "English",
      remoteId: "Remote ID", localRule: "Règle propre à ce pays", checkMap: "Avant chaque vol, regarde la carte des zones interdites",
      ins_required: "Assurance (couvre les dégâts que tu pourrais causer) : obligatoire", ins_recommended: "Assurance (couvre les dégâts que tu pourrais causer) : recommandée", ins_depends: "Assurance (couvre les dégâts que tu pourrais causer) : dépend de ta façon de voler", ins_check: "Assurance (couvre les dégâts que tu pourrais causer) : vérifie ton contrat"
    }
  };
  const lg = (document.documentElement.lang || "en").slice(0, 2);
  const lang = ["fr", "es", "de", "it", "pt"].includes(lg) ? lg : "en";
  FL.lang = lang;
  FL.lk = document.documentElement.lang === "pt-BR" ? "br" : lang; // name of the language in the files
  FL.t = k => ((S[lang] || {})[k] ?? S.en[k] ?? k);
  // On a phone a map's sheet opens under the map: scroll just enough to show that it opened
  FL.reveal = el => { const top = el.getBoundingClientRect().top; if (top > innerHeight - 180) scrollBy({ top: top - innerHeight * 0.55, behavior: "smooth" }); };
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

  // ----- fr: a space that never breaks before : ; ? ! » and after « (build.py does the same in the pages) -----
  if (lang === "fr") {
    const nb = x => x.replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0"), html = x => typeof x === "string" ? x.split(/(<[^>]+>)/).map((s, i) => i % 2 ? s : nb(s)).join("") : x;
    const ih = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML"), iah = Element.prototype.insertAdjacentHTML, tc = Object.getOwnPropertyDescriptor(Node.prototype, "textContent");
    Object.defineProperty(Element.prototype, "innerHTML", { configurable: true, get() { return ih.get.call(this); }, set(v) { ih.set.call(this, /^(SCRIPT|STYLE|TEXTAREA)$/.test(this.tagName) ? v : html(v)); } });
    Element.prototype.insertAdjacentHTML = function (p, v) { return iah.call(this, p, html(v)); };
    Object.defineProperty(Node.prototype, "textContent", { configurable: true, get() { return tc.get.call(this); }, set(v) { tc.set.call(this, typeof v === "string" && this.nodeType === 1 && !/^(SCRIPT|STYLE|TEXTAREA)$/.test(this.tagName) ? nb(v) : v); } });
  }

  // ----- es/de/it/pt: what scripts write on the page goes through the same sentence templates as the pages (tools/i18n_tr.py) -----
  if (window.FL_TR || window.FL_COLLECT) {
    const TRT = window.FL_TR || {}, COL = window.FL_COLLECT;
    const INLINE = new Set(["strong", "b", "em", "i", "a", "br", "code", "small"]);
    const NUM = /\d+(?:[.,]\d+)*/g, MARK = /<(\/?)(\d+)(\/?)>/g, LET = /[A-Za-z]/;
    const ATTR = /\b(title|placeholder|aria-label|alt)="([^"]*)"/g;
    const ent = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
    const unesc = x => x.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, c) => c[0] === "#" ? String.fromCodePoint(c[1].toLowerCase() === "x" ? parseInt(c.slice(2), 16) : +c.slice(1)) : (ent[c] ?? m));
    const escT = x => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const escA = x => escT(x).replace(/"/g, "&quot;");
    let cre = null, nameIso = null, dre = null;
    const SEP = /( – | · | › | ↗$| →$|^📍 )/;
    const init = () => {
      if (cre) return true;
      const D = window.FLYLEGAL; if (!D || !D.index) return false;
      nameIso = {}; D.index.forEach(c => { nameIso[c.name.en] = c.iso2; });
      const names = Object.keys(nameIso).sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      cre = new RegExp("(?<![\\p{L}\\p{N}_-])(?<!Transport )(" + names.join("|") + ")(?![\\p{L}\\p{N}_-])(?! Diplomatie)", "gu");
      const ds = [...new Set((D.drones || []).map(d => d.brand + " " + d.model))].sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      if (ds.length) dre = new RegExp("(?<![\\p{L}\\p{N}_-])(" + ds.join("|") + ")(?![\\p{L}\\p{N}_-])", "gu");
      return true;
    };
    const nk = document.documentElement.lang === "pt-BR" ? "br" : lang;
    const locName = iso => { const D = window.FLYLEGAL; return (D.names && D.names[iso] && D.names[iso][nk]) || (D.index.find(c => c.iso2 === iso) || { name: { en: "" } }).name.en; };
    const tpl = (text, vals) => dre ? text.split(dre).map((p, i) => i % 2 ? (vals.push(["D", p]), "{D}") : tplC(p, vals)).join("") : tplC(text, vals);
    const tplC = (text, vals) => text.split(cre).map((p, i) => {
      if (i % 2) { vals.push(["C", nameIso[p]]); return "{C}"; }
      return p.replace(NUM, m => { vals.push(["N", m]); return "{N}"; });
    }).join("");
    const fill = (tr, vals) => {
      const pick = k => vals.filter(v => v[0] === k).map(v => v[1]), cnt = k => (tr.match(new RegExp("\\{" + k + "\\}", "g")) || []).length;
      const cs = pick("C"), ns = pick("N"), ds = pick("D");
      if (cnt("C") !== cs.length || cnt("N") !== ns.length || cnt("D") !== ds.length) return null;
      let ci = 0, ni = 0, di = 0;
      const PR = window.FL_PREP || {};
      return tr.replace(/(\b(?:em|de|in|di|von|Em|De|In|Di|Von) )?\{C\}/g, (m, w) => {
        const iso = cs[ci++], p = w && PR[iso] && PR[iso][w.trim().toLowerCase()];
        return p ? (w[0] === w[0].toUpperCase() ? p[0].toUpperCase() + p.slice(1) : p) : (w || "") + locName(iso);
      }).replace(/\{D\}/g, () => ds[di++]).replace(/\{N\}/g, () => ns[ni++]);
    };
    const lookup = t => {
      if (TRT[t] != null) return TRT[t];
      if (t.includes("{C}") && !LET.test(t.replace(/\{C\}/g, ""))) return t;
      if (!SEP.test(t)) { if (COL) COL.add(t); return null; }
      let hit = false;
      const out = t.split(SEP).map((sg, i) => {
        if (i % 2 || !LET.test(sg) || /<\/?\d+\/?>/.test(sg)) return sg;
        const tr = TRT[sg.trim()];
        if (tr == null) { if (COL) COL.add(sg.trim()); return sg; }
        hit = true; return sg.slice(0, sg.length - sg.trimStart().length) + tr + sg.slice(sg.trimEnd().length);
      }).join("");
      return hit ? out : null;
    };
    const trPlain = x => {
      const core = x.trim();
      if (core.length < 2 || !LET.test(core) || !init()) return null;
      const vals = [], t = tpl(core, vals), tr = lookup(t);
      if (tr == null) return null;
      const out = fill(tr, vals);
      return out == null ? null : x.slice(0, x.length - x.trimStart().length) + out + x.slice(x.trimEnd().length);
    };
    const raw = parts => parts.map(p => p[0] === "t" ? p[1] : p[2]).join("");
    const unit = parts => {
      if (!parts.some(p => p[0] === "t" && LET.test(p[1]))) return raw(parts);
      const vals = [], pieces = [], tags = {};
      for (const p of parts) {
        if (p[0] === "t") { const txt = unesc(p[1]); if (txt.includes("<") || txt.includes("{")) return raw(parts); pieces.push(tpl(txt, vals)); }
        else { pieces.push(p[1]); tags[p[1]] = p[2]; }
      }
      const full = pieces.join(""), core = full.trim(), hasMk = /<\/?\d+\/?>/.test(core);
      let tr = hasMk ? TRT[core] : lookup(core);
      if (tr == null && hasMk) { const m = core.match(/^([^<]+?)( – | : |: )(<\d+>.*)$/); if (m && TRT[m[1].trim()] != null) tr = TRT[m[1].trim()] + m[2] + m[3]; }
      if (tr == null) { if (COL && hasMk) COL.add(core); return raw(parts); }
      const mk = z => (z.match(MARK) || []).sort().join();
      if (mk(tr) !== mk(core)) return raw(parts);
      const filled = fill(tr, vals); if (filled == null) return raw(parts);
      const out = filled.split(/(<\/?\d+\/?>)/).map((z, i) => i % 2 ? (tags[z] || "") : escT(z)).join("");
      return escT(full.slice(0, full.length - full.trimStart().length)) + out + escT(full.slice(full.trimEnd().length));
    };
    const attrs = tag => tag.replace(ATTR, (m, k, v) => { const t = trPlain(unesc(v)); return t == null ? m : `${k}="${escA(t)}"`; });
    FL.trHTML = src => {
      if (typeof src !== "string" || !src || !init()) return src;
      const toks = src.split(/(<[^>]+>)/), out = [];
      let u = [], n = 0, stack = [], has = false, skip = false, keep = null, keepDepth = 0;
      const flush = () => { if (u.length) out.push(unit(u)); u = []; n = 0; stack = []; has = false; };
      for (let tok of toks) {
        if (!tok) continue;
        if (skip) { out.push(tok); if (/^<\/(script|style)/i.test(tok)) skip = false; continue; }
        if (keep) { out.push(tok); const km = tok[0] === "<" && tok.match(/^<(\/?)([a-zA-Z0-9]+)/); if (km && km[2].toLowerCase() === keep && !/\/>$/.test(tok)) { keepDepth += km[1] ? -1 : 1; if (!keepDepth) keep = null; } continue; }
        if (tok[0] === "<") {
          const m = tok.match(/^<(\/?)([a-zA-Z0-9]+)/), name = m ? m[2].toLowerCase() : "", closing = !!(m && m[1]);
          if (!closing) tok = attrs(tok);
          if ((name === "script" || name === "style") && !closing) { flush(); out.push(tok); skip = true; continue; }
          if (!closing && /\stranslate="no"/.test(tok) && !/\/>$/.test(tok)) { flush(); out.push(tok); keep = name; keepDepth = 1; continue; }
          if (INLINE.has(name) && ((closing && stack.length && stack[stack.length - 1][0] === name) || (!closing && has))) {
            if (name === "br") { n++; u.push(["m", `<${n}/>`, tok]); }
            else if (closing) { const k = stack.pop()[1]; u.push(["m", `</${k}>`, tok]); }
            else { n++; stack.push([name, n]); u.push(["m", `<${n}>`, tok]); }
            continue;
          }
          flush(); out.push(tok);
        } else { u.push(["t", tok]); if (tok.trim()) has = true; }
      }
      flush();
      return out.join("");
    };
    FL.trPlain = x => trPlain(x) ?? x;
    const ih = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
    Object.defineProperty(Element.prototype, "innerHTML", { configurable: true, get() { return ih.get.call(this); }, set(v) { ih.set.call(this, /^(SCRIPT|STYLE)$/.test(this.tagName) ? v : FL.trHTML(v)); } });
    const iah = Element.prototype.insertAdjacentHTML;
    Element.prototype.insertAdjacentHTML = function (p, v) { return iah.call(this, p, FL.trHTML(v)); };
    const tc = Object.getOwnPropertyDescriptor(Node.prototype, "textContent");
    Object.defineProperty(Node.prototype, "textContent", { configurable: true, get() { return tc.get.call(this); }, set(v) { tc.set.call(this, typeof v === "string" && this.nodeType === 1 && !/^(SCRIPT|STYLE)$/.test(this.tagName) ? FL.trPlain(v) : v); } });
  }
})();
