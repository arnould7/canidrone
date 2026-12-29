"""Visitors, steps and email alerts, straight in the local Postgres (setup.sh, then reset.sh). Prints what is wrong, or "all good"."""
import json, subprocess, psycopg2
bad = []
def ck(n, ok, info=""):
    print(("  ok  " if ok else "  !!  ") + n + ("" if ok else f"  -> {info}")); ok or bad.append(n)
adm = psycopg2.connect("host=127.0.0.1 port=5544 user=postgres dbname=postgres"); adm.autocommit = True; A = adm.cursor()
def q(s, *a): A.execute(s, a); return A.fetchall() if A.description else None
def one(s, *a): return q(s, *a)[0][0]
def as_(role, sql, args=(), sub=None, head=None):
    db = psycopg2.connect("host=127.0.0.1 port=5544 user=postgres dbname=postgres"); c = db.cursor()
    try:
        c.execute(f"set local role {role}"); c.execute("select set_config('request.jwt.claims', %s, true), set_config('request.headers', %s, true)", (json.dumps({"sub": sub, "role": role} if sub else {"role": role}), json.dumps(head) if head else ""))
        c.execute(sql, args); r = c.fetchall() if c.description else None; db.commit(); return r
    except psycopg2.Error as e: db.rollback(); return "ERR " + (e.pgcode or "") + " " + (e.diag.message_primary or "")
    finally: db.close()
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Mobile"; PC = "Mozilla/5.0 (Windows NT 10.0) Chrome/140"
H = lambda ip, ua=UA, **k: {"cf-connecting-ip": ip, "user-agent": ua, "cf-ipcountry": "FR", **k}
def visit(path, frm="", new=True, head=None): return as_("anon", "select count_visit(%s,%s,%s)", (path, frm, new), head=head)
def n(kind, key="all"): return one("select coalesce(sum(n),0)::int from visits where kind=%s and key=%s", kind, key)
q("truncate visits, private.visit_today, private.visit_salt, rule_alerts, private.rule_changes, private.alert_sent, private.alert_runs")
# visitors
visit("/", "instagram", head=H("1.1.1.1")); visit("/countries/japan.html", "", False, H("1.1.1.1")); visit("/countries/italy.html", "", False, H("1.1.1.1")); visit("/", "", True, H("1.1.1.1"))
ck("same person, 4 pages = 1 visitor", n("visitor") == 1, n("visitor")); ck("2 arrivals = 2 visits", n("visit") == 2); ck("step 'country' once", n("step", "country") == 1); ck("phone", n("device", "phone") == 1)
visit("/fr/", "www.google.com", head=H("2.2.2.2", PC)); ck("another person", n("visitor") == 2); ck("computer", n("device", "computer") == 1)
for ua in ("Googlebot/2.1", "facebookexternalhit/1.1", "HeadlessChrome", ""): visit("/", head=H("3.3.3.3", ua))
ck("robots not counted", n("visitor") == 2 and n("visit") == 3, (n("visitor"), n("visit")))
visit("/embed.html", "", False, H("4.4.4.4")); ck("map on another site: a page, not a visitor", n("visitor") == 2 and n("page", "/embed.html") == 1)
visit("/fr/account.html", "", False, H("1.1.1.1")); as_("anon", "select count_step('signup')", head=H("1.1.1.1")); as_("anon", "select count_step('signup')", head=H("1.1.1.1"))
ck("account page, sign-up once", n("step", "account") == 1 and n("step", "signup") == 1); ck("sign-up knows its origin", n("signup_from", "instagram") == 1, q("select * from visits where kind='signup_from'"))
as_("anon", "select count_step('hack')", head=H("1.1.1.1")); ck("unknown step refused", n("step", "hack") == 0)
r = q("select h::text, src from private.visit_today"); ck("no address kept", all("1.1.1.1" not in str(x) for x in r) and not q("select 1 from visits where key like '%%1.1.1%%'"))
ck("nobody reads the codes", "ERR 42501" in str(as_("anon", "select * from private.visit_today")) and "ERR 42501" in str(as_("authenticated", "select * from visits")))
ck("nobody calls the inside functions", "ERR 42501" in str(as_("anon", "select private.visitor('x')")) and "ERR 42501" in str(as_("anon", "select alerts_take('[]')")) and "ERR 42501" in str(as_("authenticated", "select alerts_failed('[]')")))
q("update private.visit_today set day = current_date - 1"); q("update private.visit_salt set day = current_date - 1"); old = one("select count(*) from private.visit_today")
visit("/", head=H("1.1.1.1")); ck("next day: codes and secret deleted, person counted again", one("select count(*) from private.visit_today") == 1 and one("select count(*) from private.visit_salt") == 1 and n("visitor") == 3, old)
visit("/", head=None); ck("no header: no error, visit counted", n("visit") == 5, n("visit"))
# dashboard
adid = str(one("select id from auth.users where email='canidrone@gmail.com'")); m = str(one("select id from auth.users where email='pilote2@example.com'")); z = str(one("select id from auth.users where email='sanspseudo@example.com'"))
ck("dashboard closed to the others", "ERR 42501" in str(as_("authenticated", "select admin_visits(30)", sub=m)))
v = as_("authenticated", "select admin_visits(30)", sub=adid); v = v[0][0] if isinstance(v, list) else v
ck("dashboard", isinstance(v, dict) and len(v["days"]) == 30 and v["days"][-1]["u"] == 3 and v["days"][0]["u"] is None and v["before"]["u"] is None and v["accounts"]["new"] == 3, v)
ck("rules of a country, all languages together", isinstance(v, dict) and {"key": "japan", "n": 1} in v["top"]["rules"])
# alerts
add = lambda u, iso, lang="fr": as_("authenticated", "insert into rule_alerts(iso, lang) values (%s,%s)", (iso, lang), sub=u)
ck("add an alert", add(m, "JP") is None and add(m, "FR") is None and add(z, "JP", "en") is None); ck("twice the same refused", "23505" in str(add(m, "JP")))
ck("for someone else refused", "ERR 42501" in str(as_("authenticated", "insert into rule_alerts(user_id, iso) values (%s,'IT')", (z,), sub=m))); ck("without account refused", "ERR 42501" in str(as_("anon", "insert into rule_alerts(iso) values ('IT')")))
ck("own alerts only", len(as_("authenticated", "select iso from rule_alerts", sub=m)) == 2); ck("the stop code is not readable", "ERR 42501" in str(as_("authenticated", "select token from rule_alerts", sub=m)))
ch = [{"id": "x/japan.html#2026-01-01", "iso": "JP"}]; take = lambda c, most=80: as_("service_role", "select alerts_take(%s, %s)", (json.dumps(c), most))[0][0]; again = lambda: q("update private.alert_runs set at = at - interval '1 day'")
ck("first run: only takes note", take(ch) == []); again(); ck("nothing new: nothing sent", take(ch) == [])
again(); ch.append({"id": "x/japan.html#2026-12-30", "iso": "JP"}); ck("two calls at once: second does nothing", len(take(ch)) == 2 and take(ch) == []); again(); ck("same change never twice", take(ch) == [])
again(); ch += [{"id": "x/france.html#2027-01-02", "iso": "FR"}]; d = take(ch); ck("only who asked for France", [x["email"] for x in d] == ["pilote2@example.com"] and d[0]["lang"] == "fr", d)
as_("service_role", "select alerts_failed(%s)", (json.dumps(d),)); again(); ck("a failed email is tried again", len(take(ch)) == 1)
add(z, "FR"); again(); ck("older change not sent to a new request", take(ch) == [])
again(); ch += [{"id": "x/japan.html#2027-02-01", "iso": "JP"}]; ck("limit per day, the rest the next day", len(take(ch, 1)) == 1); again(); ck("... the rest", len(take(ch, 1)) == 1)
q("update auth.users set email_confirmed_at = null where id=%s", z); again(); ch += [{"id": "x/japan.html#2027-03-01", "iso": "JP"}]; ck("unconfirmed address: no email", [x["email"] for x in take(ch)] == ["pilote2@example.com"]); q("update auth.users set email_confirmed_at = now() where id=%s", z)
t = str(one("select token from rule_alerts where user_id=%s and iso='JP'", m)); ck("stop link, without signing in", as_("anon", "select stop_alert(%s)", (t,)) == [("JP",)] and as_("anon", "select stop_alert(%s)", (t,)) == [(None,)]); ck("... only that one", one("select count(*) from rule_alerts") == 3, one("select count(*) from rule_alerts"))
for i in range(70): add(m, "%s%s" % (chr(65 + i // 26), chr(65 + i % 26)))
ck("60 alerts at most", one("select count(*) from rule_alerts where user_id=%s", m) == 60)
q("delete from auth.users where id=%s", z); ck("account deleted: alerts deleted", one("select count(*) from rule_alerts where user_id=%s", z) == 0)
print("all good" if not bad else f"{len(bad)} wrong")
