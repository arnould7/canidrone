// Once a day (pg_cron, see "Every day" in supabase/schema.sql): reads the public feed of rule changes (changes.xml, made by build.py),
// asks the database who wants to know (alerts_take) and writes to them through Resend. Calling it twice sends nothing twice.
// Secret to add in Supabase: RESEND_API_KEY. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are already there.
const SITE = "https://canidrone.com/";
const FROM = "CanIDrone <alerts@canidrone.com>", REPLY = "canidrone@gmail.com", MOST = 80; // Resend free: 100 emails a day, sign-up emails included

type Entry = { id: string; iso: string; title: string; text: string; link: string };
type Due = { user: string; email: string; iso: string; lang: string; token: string; change: string };

const SAY: Record<string, { see: string; why: string; stop: string; check: string }> = {
  en: { see: "See the rules and the steps", why: "You get this email because you asked to know when the drone rules of this country change.", stop: "Stop these emails", check: "Always confirm with the national authority before you fly." },
  fr: { see: "Voir les règles et les étapes", why: "Tu reçois cet e-mail parce que tu as demandé à savoir quand les règles drone de ce pays changent.", stop: "Arrêter ces e-mails", check: "Confirme toujours auprès de l'autorité du pays avant de voler." },
  es: { see: "Ver las reglas y los pasos", why: "Recibes este correo porque pediste saber cuándo cambian las reglas de drones de este país.", stop: "Dejar de recibir estos correos", check: "Confirma siempre con la autoridad del país antes de volar." },
  de: { see: "Regeln und Schritte ansehen", why: "Du bekommst diese E-Mail, weil du wissen wolltest, wann sich die Drohnenregeln dieses Landes ändern.", stop: "Diese E-Mails beenden", check: "Frag vor dem Flug immer bei der Behörde des Landes nach." },
  it: { see: "Vedi le regole e i passaggi", why: "Ricevi questa e-mail perché hai chiesto di sapere quando cambiano le regole sui droni di questo paese.", stop: "Interrompi queste e-mail", check: "Conferma sempre con l'autorità del paese prima di volare." },
  pt: { see: "Ver as regras e os passos", why: "Recebes este e-mail porque pediste para saber quando mudam as regras de drones deste país.", stop: "Parar estes e-mails", check: "Confirma sempre junto da autoridade do país antes de voar." },
  br: { see: "Ver as regras e os passos", why: "Você recebe este e-mail porque pediu para saber quando mudam as regras de drones deste país.", stop: "Parar estes e-mails", check: "Confirme sempre com a autoridade do país antes de voar." },
};

const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pick = (x: string, re: RegExp) => unesc((x.match(re) || ["", ""])[1]);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function parse(xml: string): Entry[] {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, x]) => ({
    id: pick(x, /<id>([^<]*)<\/id>/), iso: pick(x, /<category term="([A-Z]{2})"/), title: pick(x, /<title>([^<]*)<\/title>/),
    text: pick(x, /<summary>([^<]*)<\/summary>/), link: pick(x, /<link href="([^"]*)"/),
  })).filter((e) => e.id && e.iso && e.title && e.link.startsWith(SITE));
}

export function letter(e: Entry, d: Due, api: string) {
  const s = SAY[d.lang] || SAY.en, base = SITE + (d.lang === "en" ? "" : d.lang + "/"), stop = `${base}account.html?stop=${d.token}`, go = `${e.link}?via=email-alert`;
  return {
    from: FROM, to: [d.email], reply_to: REPLY, subject: e.title.slice(0, 180),
    headers: { "List-Unsubscribe": `<${api}/functions/v1/rule-alerts?stop=${d.token}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    text: `${e.title}\n\n${e.text}\n\n${s.see}: ${go}\n\n${s.check}\n\n--\n${s.why}\n${s.stop}: ${stop}\n`,
    html: `<div style="max-width:560px;margin:0 auto;padding:24px 20px;font:16px/1.6 Verdana,sans-serif;color:#1c1330;background:#ffffff">
<p style="margin:0 0 20px;font-weight:700">CanIDrone</p>
<h1 style="margin:0 0 14px;font-size:24px;line-height:1.25">${esc(e.title)}</h1>
<p style="margin:0 0 24px">${esc(e.text)}</p>
<p style="margin:0 0 24px"><a href="${esc(go)}" style="display:inline-block;padding:12px 20px;border-radius:4px;background:#1c1330;color:#ffffff;text-decoration:none;font-weight:700">${s.see}</a></p>
<p style="margin:0 0 24px;font-size:14px">${s.check}</p>
<p style="margin:0;padding-top:16px;border-top:1px solid #cccccc;font-size:13px;color:#4b4160">${s.why}<br><a href="${esc(stop)}" style="color:#4b4160">${s.stop}</a></p></div>`,
  };
}

export async function handle(req: Request, env: (k: string) => string | undefined, get: typeof fetch = fetch, pause = 600): Promise<Response> {
  const api = env("SUPABASE_URL")!, key = env("SUPABASE_SERVICE_ROLE_KEY")!, mail = env("RESEND_API_KEY");
  const rpc = async (fn: string, body: unknown) => {
    const r = await get(`${api}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`${fn} ${r.status}`);
    return r.status === 204 ? null : await r.json().catch(() => null);
  };
  if (req.method !== "POST") return new Response("Only POST", { status: 405 });
  // "Unsubscribe" button of the mail programs
  const stop = new URL(req.url).searchParams.get("stop");
  if (stop) { if (/^[0-9a-f-]{36}$/i.test(stop)) await rpc("stop_alert", { t: stop }); return new Response("ok"); }
  if (!mail) return new Response("RESEND_API_KEY is missing", { status: 500 }); // before alerts_take: nothing is booked for nothing

  const feeds: Record<string, Entry[]> = {};
  const feed = async (lang: string) => {
    if (!feeds[lang]) { const r = await get(`${SITE}${lang === "en" ? "" : lang + "/"}changes.xml`); if (!r.ok) throw new Error(`feed ${lang} ${r.status}`); feeds[lang] = parse(await r.text()); }
    return feeds[lang];
  };
  const all = await feed("en"); if (!all.length) throw new Error("empty feed");
  const due: Due[] = await rpc("alerts_take", { changes: all.map(({ id, iso }) => ({ id, iso })), most: MOST }) || [];
  const failed: Due[] = []; let sent = 0;
  for (const d of due) {
    try {
      const e = (await feed(SAY[d.lang] ? d.lang : "en").catch(() => all)).find((x) => x.id === d.change) || all.find((x) => x.id === d.change);
      if (!e) throw new Error("no entry");
      const r = await get("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${mail}`, "Content-Type": "application/json", "Idempotency-Key": `alert-${d.user}-${d.change}`.slice(0, 250) }, body: JSON.stringify(letter(e, d, api)) });
      if (!r.ok) throw new Error(`resend ${r.status}`);
      sent++;
    } catch (x) { console.error(String(x)); failed.push(d); }
    await wait(pause);
  }
  if (failed.length) await rpc("alerts_failed", { rows: failed.map(({ user, change }) => ({ user, change })) });
  return Response.json({ changes: all.length, sent, failed: failed.length });
}

// @ts-ignore: Deno only exists on Supabase, the tests run this file with Node
if (typeof Deno !== "undefined") Deno.serve((req: Request) => handle(req, (k) => Deno.env.get(k)));
