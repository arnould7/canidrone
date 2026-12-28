"""Small stand-in for PostgREST, for the tests only: just the requests src/store.js sends, run in the local Postgres with the real roles and row-level security."""
import http.server, json, re, sys, urllib.parse, base64, uuid, datetime, decimal
import psycopg2, psycopg2.extras
from psycopg2 import sql
DB = "host=127.0.0.1 port=5544 user=authenticator dbname=postgres"
I = sql.Identifier
def enc(o):
    if isinstance(o, (datetime.datetime, datetime.date)): return o.isoformat()
    if isinstance(o, decimal.Decimal): return float(o)
    return str(o)
def where(q):
    parts, vals = [], []
    for k, v in q:
        if k in ("select", "order", "limit", "offset", "columns", "on_conflict"): continue
        neg = v.startswith("not."); v = v[4:] if neg else v
        op, _, x = v.partition(".")
        if op == "is": p = sql.SQL("{} is " + {"null": "null", "true": "true", "false": "false"}[x]).format(I(k))
        elif op == "in":
            L = [a.strip('"') for a in re.findall(r'"[^"]*"|[^,()]+', x[1:-1])]
            p = sql.SQL("{}::text = any(%s)").format(I(k)); vals.append(L)
        else:
            p = sql.SQL("{} " + {"eq": "=", "lt": "<", "gt": ">", "lte": "<=", "gte": ">=", "neq": "<>"}[op] + " %s").format(I(k)); vals.append(x)
        parts.append(sql.SQL("not ({})").format(p) if neg else p)
    return (sql.SQL(" where ") + sql.SQL(" and ").join(parts) if parts else sql.SQL("")), vals
def cols(s): return sql.SQL("*") if not s or s == "*" else sql.SQL(", ").join(I(c.strip()) for c in s.split(","))
def adapt(v): return psycopg2.extras.Json(v) if isinstance(v, dict) else v
class H(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(s, *a): pass
    def out(s, c, o):
        b = b"" if o is None else json.dumps(o, default=enc).encode(); s.send_response(c); s.send_header("content-type", "application/json"); s.send_header("content-length", str(len(b))); s.end_headers(); s.wfile.write(b)
    def run(s):
        u = urllib.parse.urlsplit(s.path); q = urllib.parse.parse_qsl(u.query, keep_blank_values=True); d = dict(q); name = u.path.strip("/")
        n = int(s.headers.get("content-length") or 0); body = json.loads(s.rfile.read(n)) if n else None
        a = s.headers.get("authorization", ""); role, claims = "anon", {}
        if a.startswith("Bearer ey") and a.count(".") == 2:
            c = a.split(".")[1]; claims = json.loads(base64.urlsafe_b64decode(c + "=" * (-len(c) % 4))); role = claims.get("role", "anon")
        prefer, one = s.headers.get("prefer", ""), "vnd.pgrst.object" in s.headers.get("accept", "")
        db = psycopg2.connect(DB); cur = db.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
        try:
            cur.execute(sql.SQL("set local role {}").format(I(role))); cur.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps(claims),))
            w, vals = where(q) if not name.startswith("rpc/") else (None, None); back = sql.SQL(" returning ") + cols(d.get("select")) if "return=representation" in prefer else sql.SQL("")
            if name.startswith("rpc/"):
                args = body or {}; fn = name[4:]
                cur.execute(sql.SQL("select to_jsonb(r) as v from {}({}) r").format(I(fn), sql.SQL(", ").join(sql.SQL("{} => %s").format(I(k)) for k in args)), [adapt(v) for v in args.values()])
                rows = [r["v"] for r in cur.fetchall()]
                cur.execute("select proretset, prorettype::regtype::text t from pg_proc where proname=%s", (fn,)); f = cur.fetchone(); db.commit()
                return s.out(204, None) if f["t"] == "void" else s.out(200, rows if f["proretset"] else rows[0] if rows else None)
            if s.command == "GET":
                o = sql.SQL("")
                if d.get("order"): o = sql.SQL(" order by ") + sql.SQL(", ").join(sql.SQL("{} " + ("desc" if ".desc" in x else "asc") + (" nulls first" if ".nullsfirst" in x else "")).format(I(x.split(".")[0])) for x in d["order"].split(","))
                cur.execute(sql.SQL("select {} from {}").format(cols(d.get("select")), I(name)) + w + o + sql.SQL(f" limit {int(d['limit'])}" if d.get("limit") else ""), vals); rows = cur.fetchall()
            elif s.command == "POST":
                L = body if isinstance(body, list) else [body]; rows = []
                for r in L:
                    k = list(r); st = sql.SQL("insert into {} ({}) values ({})").format(I(name), sql.SQL(", ").join(map(I, k)), sql.SQL(", ").join([sql.Placeholder()] * len(k)))
                    if "merge-duplicates" in prefer:
                        key = d.get("on_conflict", "id").split(","); st += sql.SQL(" on conflict ({}) do update set {}").format(sql.SQL(", ").join(map(I, key)), sql.SQL(", ").join(sql.SQL("{0} = excluded.{0}").format(I(x)) for x in k))
                    cur.execute(st + back, [adapt(r[x]) for x in k]); rows += cur.fetchall() if cur.description else []
            elif s.command == "PATCH": cur.execute(sql.SQL("update {} set {}").format(I(name), sql.SQL(", ").join(sql.SQL("{} = %s").format(I(k)) for k in body)) + w + back, [adapt(v) for v in body.values()] + vals); rows = cur.fetchall() if cur.description else []
            elif s.command == "DELETE": cur.execute(sql.SQL("delete from {}").format(I(name)) + w + back, vals); rows = cur.fetchall() if cur.description else []
            db.commit()
            if one: return s.out(200, rows[0]) if len(rows) == 1 else s.out(406, {"code": "PGRST116", "message": f"{len(rows)} rows", "details": "", "hint": None})
            if s.command != "GET" and "return=representation" not in prefer: return s.out(201 if s.command == "POST" else 204, None)
            return s.out(200, rows)
        except psycopg2.Error as e:
            db.rollback(); c = e.pgcode or "XX000"; s.out(409 if c == "23505" else 403 if c == "42501" else 400, {"code": c, "message": (e.diag.message_primary or str(e)), "details": e.diag.message_detail, "hint": e.diag.message_hint})
        finally: db.close()
    do_GET = do_POST = do_PATCH = do_DELETE = run
if __name__ == "__main__": http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 5545), H).serve_forever()
