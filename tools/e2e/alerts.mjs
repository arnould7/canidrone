// The function that sends the emails, with a fake database and a fake mail service: node --experimental-strip-types tools/e2e/alerts.mjs (after python3 build.py)
import { readFileSync, writeFileSync } from "node:fs";
import { handle, parse, letter } from "../../supabase/functions/rule-alerts/index.ts";
const doc = f => readFileSync(new URL("../../docs/" + f, import.meta.url), "utf8"), bad = [], ck = (n, ok, i = "") => { console.log((ok ? "  ok  " : "  !!  ") + n + (ok ? "" : "  -> " + JSON.stringify(i))); if (!ok) bad.push(n); };
const en = parse(doc("changes.xml")), n = JSON.parse(readFileSync(new URL("../../data/changes.json", import.meta.url), "utf8")).length;
ck("every change is read", en.length === n, [en.length, n]);
const same = ["fr", "es", "de", "it", "pt", "br"].every(l => parse(doc(l + "/changes.xml")).map(x => x.id).join() === en.map(x => x.id).join()); ck("same changes in every language", same); ck("each change has its own id", new Set(en.map(x => x.id)).size === n);
const due = ["en", "fr", "de"].map((lang, i) => ({ user: "u" + i, email: i === 2 ? "bad@example.com" : `p${i}@example.com`, iso: en[0].iso, lang, token: "11111111-1111-4111-8111-11111111111" + i, change: en[0].id }));
const mails = [], calls = [], env = k => ({ SUPABASE_URL: "https://db.test", SUPABASE_SERVICE_ROLE_KEY: "k", RESEND_API_KEY: "r" })[k];
const get = async (u, o) => {
  u = String(u); if (u.startsWith("https://canidrone.com/")) return new Response(doc(u.slice(22)));
  const b = JSON.parse(o.body); calls.push([u, b]);
  if (u.includes("alerts_take")) return Response.json(due); if (u.includes("rpc/")) return new Response(null, { status: 204 });
  if (b.to[0] === "bad@example.com") return new Response("no", { status: 422 }); mails.push([b, o.headers]); return Response.json({ id: "1" });
};
const req = (q = "", m = "POST") => new Request("https://db.test/functions/v1/rule-alerts" + q, { method: m });
const r = await (await handle(req(), env, get, 0)).json(); ck("2 sent, 1 failed", r.sent === 2 && r.failed === 1, r); ck("the failed one goes back", calls.at(-1)[0].includes("alerts_failed") && calls.at(-1)[1].rows[0].user === "u2", calls.at(-1));
ck("each in their language", mails[0][0].subject === en[0].title && mails[1][0].text.includes("Arrêter ces e-mails: https://canidrone.com/fr/account.html?stop=11111111-1111-4111-8111-111111111111"), mails[1][0].text);
ck("link to the page of the country", mails[1][0].html.includes("https://canidrone.com/fr/countries/") && mails[1][0].html.includes("via=email-alert")); ck("never twice", mails.every(m => m[1]["Idempotency-Key"]));
ck("no key: nothing booked", (await handle(req(), k => k === "RESEND_API_KEY" ? undefined : env(k), async () => { throw new Error("called"); }, 0)).status === 500);
calls.length = 0; ck("one-click unsubscribe", (await handle(req("?stop=" + due[0].token), env, get, 0)).status === 200 && calls.length === 1 && calls[0][0].includes("stop_alert")); ck("GET refused", (await handle(req("", "GET"), env, get, 0)).status === 405);
const evil = letter({ ...en[0], title: "<script>x</script>" }, due[0], "https://db.test"); ck("html is escaped", !evil.html.includes("<script>"));
if (process.argv[2]) writeFileSync(process.argv[2], mails[1][0].html);
console.log(bad.length ? bad.length + " wrong" : "all good"); process.exit(bad.length ? 1 : 0);
