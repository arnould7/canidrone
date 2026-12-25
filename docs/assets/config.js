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
  // Switch to true when ads or cookie-based statistics are added: the cookie banner then appears automatically.
  ads: false,
  cookieAnalytics: false
};
