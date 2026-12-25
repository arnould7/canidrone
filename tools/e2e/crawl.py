# clique sur chaque élément cliquable de chaque page et signale : erreurs JS, erreurs de la base, éléments sans effet, éléments recouverts
import sys, json, hashlib, concurrent.futures as cf
from playwright.sync_api import sync_playwright
BASE=sys.argv[1]; PAGES=sys.argv[2].split(","); STATES=sys.argv[3].split(","); VPS={"pc":(1280,900),"tel":(390,844)}; VP=sys.argv[4].split(","); DEPTH=int(sys.argv[5]) if len(sys.argv)>5 else 2
SNAP="""()=>{const v=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};let s=location.href+'|'+Math.round(scrollY/40)+'|'+document.documentElement.className+'|'+(document.activeElement?document.activeElement.tagName+(document.activeElement.name||''):'')+'|';
document.querySelectorAll('body *').forEach(e=>{if(e.closest('canvas,.leaflet-tile-pane'))return;s+=e.tagName[0]+(v(e)?1:0)+(e.className&&e.className.baseVal===undefined?e.className:'')+(e.getAttribute('aria-pressed')||'')+(e.open?'o':'')+(e.checked?'c':'')+((e.tagName==='SELECT'||e.tagName==='INPUT')?e.value:'')+(e.children.length?'':e.textContent)});
s+='|'+(window.__fx||0);return s}"""
INIT="""window.__fx=0;window.print=()=>{window.__fx++};const c=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){window.__fx++;if(!this.download)c.call(this)};if(navigator.clipboard)navigator.clipboard.writeText=async()=>{window.__fx++};const sc=Element.prototype.scrollIntoView;Element.prototype.scrollIntoView=function(o){window.__fx++;sc.call(this,true)};"""
SEL="button, summary, [role=button], select, input[type=checkbox], input[type=radio], label.file, a[href^='#'], a:not([href]), [data-act]"
def visible(pg):
    return pg.evaluate("""(S)=>[...document.querySelectorAll(S)].map((e,i)=>{const r=e.getBoundingClientRect();const st=getComputedStyle(e);return {i,ok:r.width>1&&r.height>1&&st.visibility!=='hidden'&&!e.disabled&&!e.matches('.skip'),tag:e.tagName.toLowerCase(),txt:(e.getAttribute('aria-label')||e.innerText||e.name||'').trim().replace(/\\s+/g,' ').slice(0,60),cls:(e.className.baseVal===undefined?e.className:'')+' '+Object.entries(e.dataset).map(x=>x.join('=')).join(' ').slice(0,50),pressed:e.getAttribute('aria-pressed')||e.getAttribute('aria-selected'),on:e.classList.contains('on')}}).filter(x=>x.ok)""",SEL)
def run(job):
    path,state,vp=job; out=[]
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]); w,h=VPS[vp]
        c=b.new_context(viewport={"width":w,"height":h},service_workers="block",has_touch=vp=="tel",is_mobile=vp=="tel",locale="fr-FR"); c.add_init_script(INIT)
        c.route(lambda u:"127.0.0.1" not in u,lambda r:r.abort())
        if state!="out":
            import urllib.request
            r=urllib.request.Request(BASE+"/auth/v1/token?grant_type=password",data=json.dumps({"email":state,"password":"motdepasse1"}).encode(),headers={"content-type":"application/json"})
            s=urllib.request.urlopen(r).read().decode(); c.add_init_script("if(!sessionStorage.__in){sessionStorage.__in=1;localStorage.setItem('sb-127-auth-token',%s)}"%json.dumps(s))
        errs=[]; notes=[]
        def new():
            pg=c.new_page(); pg.on("pageerror",lambda e:errs.append("JS "+str(e)[:160])); pg.on("dialog",lambda d:d.accept("test" if d.type=="prompt" else None) if d.type!="alert" else (notes.append("ALERTE "+d.message[:80]),d.accept()))
            pg.on("response",lambda r:errs.append(f"HTTP {r.status} {r.request.method} {r.url[len(BASE):][:110]}") if r.status>=400 and BASE in r.url else None); return pg
        pg=new(); pg.goto(BASE+path); pg.wait_for_timeout(1300)
        if errs: out.append(("CHARGEMENT",path,state,vp,"",list(errs))); errs.clear()
        items=visible(pg); seen=set(); n=0
        # liens : recouverts ?
        links=pg.evaluate("""()=>{const bad=[];document.querySelectorAll('a[href]').forEach(a=>{const r0=a.getBoundingClientRect();if(r0.width<2||r0.height<2)return;a.scrollIntoView();window.scrollBy(0,-innerHeight/2);const r=a.getClientRects()[0];if(!r)return;const x=r.left+Math.min(r.width/2,20),y=r.top+r.height/2;if(x<0||x>innerWidth||y<0||y>innerHeight)return;const t=document.elementFromPoint(x,y);if(t&&!a.contains(t)&&!t.contains(a))bad.push((a.innerText||a.className).trim().slice(0,40)+' <- '+t.tagName+'.'+(t.className||''))});scrollTo(0,0);return bad}""")
        if links: out.append(("LIEN RECOUVERT",path,state,vp,"",links[:6]))
        KEY=lambda it:(it["tag"],it["cls"].split(" data")[0].split("=")[0],it["txt"])
        def fresh():
            pg.goto("about:blank"); pg.goto(BASE+path); pg.wait_for_timeout(750)
        def act(it):
            """clique un élément retrouvé par son texte ; renvoie ('ok'|'rien'|'absent'|message, nouveaux éléments)"""
            now=visible(pg); m=[x for x in now if KEY(x)==KEY(it)]
            if not m: return "absent",[]
            L=pg.locator(SEL).nth(m[0]["i"]); errs.clear(); notes.clear()
            try:
                L.evaluate("e=>{let d=e.parentElement.closest('details:not([open])');while(d){d.open=true;d=d.parentElement&&d.parentElement.closest('details:not([open])')}}",timeout=2000); L.scroll_into_view_if_needed(timeout=1500); pg.wait_for_timeout(100); a=pg.evaluate(SNAP); pages=len(c.pages)
                before={KEY(x) for x in visible(pg)}
                if it["tag"]=="select":
                    o=L.evaluate("e=>[...e.querySelectorAll('option')].map(x=>x.value)"); cur=L.input_value(); alt=[x for x in o if x!=cur and x]
                    if not alt: return "absent",[]
                    L.select_option(alt[-1],timeout=1500)
                else: L.click(timeout=1800)
                pg.wait_for_timeout(700); z=pg.evaluate(SNAP); same=a==z and len(c.pages)==pages and not notes
                while len(c.pages)>pages: c.pages[-1].close()
                new=[x for x in visible(pg) if KEY(x) not in before] if pg.url.split("#")[0]==(BASE+path).split("#")[0] else []
                if same and not(m[0]["pressed"]=="true" or m[0]["on"]): return "rien",new
                return "ok",new
            except Exception as e:
                ls=str(e).splitlines(); return "IMPOSSIBLE "+next((l.strip() for l in ls if "intercepts" in l or "not visible" in l or "outside" in l),ls[0])[:150],[]
        def rep(chain,r):
            name=" > ".join(f'{x["tag"]} [{x["txt"][:40]}]' for x in chain)
            if r=="rien": out.append(("SANS EFFET",path,state,vp,name,list(errs)))
            elif r.startswith("IMPOSSIBLE"): out.append(("CLIC IMPOSSIBLE",path,state,vp,name,[r]))
            if errs and r!="rien": out.append(("ERREUR",path,state,vp,name,list(errs)))
        done2=set()
        for it in items:
            key=KEY(it)
            if key in seen: continue
            fam=(it["tag"],it["cls"][:14]); k=sum(1 for x in seen if (x[0],x[1][:14])==fam); seen.add(key)
            if k>=6 or "confirm-delete" in it["cls"]: continue
            fresh(); r,new=act(it)
            if r=="absent": continue
            n+=1; rep([it],r)
            if DEPTH<2 or it["tag"]=="select": continue
            nn=0
            for x in new:
                kx=KEY(x)
                if kx in done2 or kx in {KEY(y) for y in items} or "confirm-delete" in x["cls"] or nn>=9: continue
                done2.add(kx); nn+=1; fresh(); r1,_=act(it)
                if r1!="ok": continue
                r2,_=act(x)
                if r2=="absent": continue
                n+=1; rep([it,x],r2)
        b.close()
    return path,state,vp,n,out
jobs=[(p,s,v) for p in PAGES for s in STATES for v in VP]; tot=0
with cf.ProcessPoolExecutor(4) as ex:
    for path,s,v,n,out in ex.map(run,jobs):
        tot+=n; print(f"== {path} {s} {v}: {n} éléments, {len(out)} remarques",flush=True)
        for o in out: print("  ",o[0],"|",o[4][:130],"|",o[5][:4],flush=True)
print("TOTAL",tot)
