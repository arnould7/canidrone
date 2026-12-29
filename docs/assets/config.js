/* Supabase project "canidrone" (see SETUP.md).
   Empty values = demo mode (everything stays in the visitor's browser).
   The anon key is public by design: security comes from the row-level policies in supabase/schema.sql. */
window.FLYLEGAL_CONFIG = {
  supabaseUrl: "https://nnooijobmtpkimexmivq.supabase.co",
  supabaseAnonKey: "sb_publishable_WxWQFXd107XI-SVgZ-dI2A_JLWwVvzA",
  // Switch to true once the Google provider is enabled in Supabase: the "Continue with Google" button then appears.
  google: false,
  // The Premium subscription. false = no subscription anywhere; four tools are then free for everyone (list "FREE" in store.js), the other ones stay hidden.
  // build.py reads this value too: change it here, then run python3 build.py.
  premium: false,
  // "Email me if the rules change" on the country pages. true only once the emails can leave (SETUP.md, part 8). build.py reads this value too. The test site always has it.
  alerts: false,
  // Ads (Google AdSense), read by build.py too: change them here, then run python3 build.py. Before "ads: true", follow "Publicité" in SETUP.md.
  ads: false,
  adsenseId: "pub-6458485704727344", // publisher number of the AdSense account (public): also written in ads.txt and in every page
  adSlot: "" // number of the ad unit, 10 digits
};
