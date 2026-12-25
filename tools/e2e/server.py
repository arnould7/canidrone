import http.server, json, urllib.request, urllib.error, urllib.parse, os, hmac, hashlib, base64, time, subprocess, functools, sys
DOCS=sys.argv[1]; PORT=int(sys.argv[2]); SECRET=b"x"*40; FILES="/home/claude/e2e/files"; LOG=open("/home/claude/e2e/api.log","a")
os.makedirs(FILES,exist_ok=True)
b64=lambda b: base64.urlsafe_b64encode(b).rstrip(b"=").decode()
def tok(u):
    h=b64(b'{"alg":"HS256","typ":"JWT"}'); p=b64(json.dumps({"sub":u["id"],"role":"authenticated","aud":"authenticated","email":u["email"],"exp":int(time.time())+36000,"iat":int(time.time()),"session_id":u["id"]}).encode())
    return f"{h}.{p}."+b64(hmac.new(SECRET,f"{h}.{p}".encode(),hashlib.sha256).digest())
def sql(q):
    r=subprocess.run(["psql","-h","127.0.0.1","-p","5544","-U","postgres","-tAc",q],capture_output=True,text=True)
    if r.returncode: raise Exception(r.stderr)
    return r.stdout.strip()
q=lambda s:"'"+str(s).replace("'","''")+"'"
def user(where):
    s=sql(f"select row_to_json(u) from auth.users u where {where}"); return json.loads(s.splitlines()[0]) if s else None
def pub(u): return {"id":u["id"],"aud":"authenticated","role":"authenticated","email":u["email"],"email_confirmed_at":u["email_confirmed_at"],"app_metadata":{"provider":"email","providers":["email"]},"user_metadata":u["raw_user_meta_data"],"identities":[{"id":u["id"],"provider":"email"}],"created_at":u["created_at"]}
def sess(u): return {"access_token":tok(u),"token_type":"bearer","expires_in":36000,"expires_at":int(time.time())+36000,"refresh_token":u["id"],"user":pub(u)}
class H(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    def __init__(s,*a): super().__init__(*a,directory=DOCS)
    def log_message(s,*a): pass
    def out(s,c,o,ct="application/json",extra={}):
        b=o if isinstance(o,bytes) else json.dumps(o).encode(); s.send_response(c); s.send_header("content-type",ct); s.send_header("content-length",str(len(b)))
        for k,v in extra.items(): s.send_header(k,v)
        s.end_headers(); s.wfile.write(b if s.command!="HEAD" else b"")
        if c>=400: LOG.write(f"{c} {s.command} {s.path[:160]} {b[:300].decode('utf-8','ignore')}\n"); LOG.flush()
    def api(s):
        n=int(s.headers.get("content-length") or 0); body=s.rfile.read(n) if n else b""; P=s.path
        if P.startswith("/rest/v1/"):
            h={k:v for k,v in s.headers.items() if k.lower() in("accept","content-type","prefer","range","accept-profile","content-profile")}
            a=s.headers.get("authorization","")
            if a.startswith("Bearer ey"): h["authorization"]=a
            r=urllib.request.Request("http://127.0.0.1:5545/"+P[9:],data=body if n or s.command in("POST","PATCH") else None,method=s.command,headers=h)
            try: x=urllib.request.urlopen(r); return s.out(x.status,x.read(),x.headers.get("content-type","application/json"),{"content-range":x.headers.get("content-range") or "*/*"})
            except urllib.error.HTTPError as e: return s.out(e.code,e.read())
        J=json.loads(body) if body[:1]==b"{" else {}
        u=None; a=s.headers.get("authorization","")
        if a.startswith("Bearer ey"):
            c=a.split(".")[1]; u=user("id="+q(json.loads(base64.urlsafe_b64decode(c+"=="))["sub"]))
        if P.startswith("/auth/v1/"):
            e=P[9:].split("?")[0]
            if e=="signup":
                if user("email="+q(J["email"].lower())): return s.out(200,{"id":"x","email":J["email"],"identities":[],"aud":"authenticated","app_metadata":{},"user_metadata":{},"created_at":"2026-12-25T00:00:00Z"})
                sql(f"insert into auth.users(email,encrypted_password,raw_user_meta_data) values({q(J['email'].lower())},{q(J['password'])},{q(json.dumps(J.get('data') or {}))}::jsonb)"); return s.out(200,pub(user("email="+q(J["email"].lower()))))
            if e=="token":
                if "refresh_token" in P: v=user("id="+q(J["refresh_token"])); return s.out(200,sess(v)) if v else s.out(400,{"code":400,"error_code":"refresh_token_not_found","msg":"x"})
                v=user("email="+q(J["email"].lower()))
                if not v or v["encrypted_password"]!=J["password"]: return s.out(400,{"code":400,"error_code":"invalid_credentials","msg":"Invalid login credentials"})
                if not v["email_confirmed_at"]: return s.out(400,{"code":400,"error_code":"email_not_confirmed","msg":"Email not confirmed"})
                return s.out(200,sess(v))
            if e=="user":
                if not u: return s.out(401,{"code":401,"msg":"no user"})
                if s.command=="PUT" and J.get("password"): sql(f"update auth.users set encrypted_password={q(J['password'])} where id={q(u['id'])}")
                r=pub(u); 
                if J.get("email"): r["new_email"]=J["email"]
                return s.out(200,r)
            if e=="logout": return s.out(204,b"")
            return s.out(200,{})
        if P.startswith("/storage/v1/object/"):
            k=P[len("/storage/v1/object/"):].split("?")[0]
            if s.command=="GET":
                f=os.path.join(FILES,k.replace("public/","",1).replace("/","_")); return s.out(200,open(f,"rb").read(),"image/jpeg") if os.path.exists(f) else s.out(404,{"error":"nf"})
            if not u: return s.out(403,{"statusCode":"403","message":"new row violates row-level security policy"})
            if s.command=="POST":
                b,name=k.split("/",1)
                if name.split("/")[0]!=u["id"]: return s.out(403,{"statusCode":"403","message":"new row violates row-level security policy"})
                i=body.find(b"\xff\xd8"); open(os.path.join(FILES,k.replace("/","_")),"wb").write(body[i:]); sql(f"insert into storage.objects(bucket_id,name,owner) values({q(b)},{q(name)},{q(u['id'])}) on conflict do nothing"); return s.out(200,{"Key":k,"Id":"1"})
            if s.command=="DELETE": return s.out(200,[])
        return s.out(404,{"msg":"?"})
    def do_GET(s):
        if s.path.split("?")[0].endswith("/assets/config.js"):
            t=open(DOCS+"/assets/config.js").read().replace("https://nnooijobmtpkimexmivq.supabase.co",f"http://127.0.0.1:{PORT}").replace("sb_publishable_WxWQFXd107XI-SVgZ-dI2A_JLWwVvzA","anon-key"); return s.out(200,t.encode(),"text/javascript")
        if s.path.startswith(("/rest/","/auth/","/storage/")): return s.api()
        return super().do_GET()
    def do_HEAD(s): return s.api() if s.path.startswith(("/rest/","/auth/","/storage/")) else super().do_HEAD()
    do_POST=do_PATCH=do_DELETE=do_PUT=lambda s:s.api()
http.server.ThreadingHTTPServer(("127.0.0.1",PORT),H).serve_forever()
