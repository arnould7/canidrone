import json, sys, subprocess
from playwright.sync_api import sync_playwright
from PIL import Image
Image.new("RGB",(900,600),(40,120,90)).save("/home/claude/e2e/photo.jpg")
B="http://127.0.0.1:8080/"; U=B+sys.argv[1] if len(sys.argv)>1 else B+"fr/"; VP=sys.argv[2] if len(sys.argv)>2 else "pc"
q=lambda s:subprocess.run(["psql","-h","127.0.0.1","-p","5544","-U","postgres","-tAc",s],capture_output=True,text=True).stdout.strip()
bad=[]; N=0
def ck(name,ok,info=""):
    global N; N+=1; print(("  ok  " if ok else "  !!  ")+name+("" if ok else f"   -> {info}"),flush=True)
    if not ok: bad.append(name)
def mock(r):
    u=r.request.url; J=lambda o:r.fulfill(status=200,content_type="application/json",headers={"access-control-allow-origin":"*"},body=json.dumps(o))
    if "nominatim" in u and "reverse" in u: return J({"display_name":"Doolin, Clare, Irlande","address":{"country_code":"ie"}})
    if "nominatim" in u: return J([])
    if "open-meteo" in u: return J({"utc_offset_seconds":0,"current":{"temperature_2m":12,"precipitation":0,"wind_speed_10m":14,"wind_gusts_10m":22,"weather_code":2},"daily":{"sunset":["2026-12-25T16:20"]}})
    if "data.geopf.fr/wfs" in u: return J({"features":[]})
    return r.abort()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    def ctx(email):
        c=b.new_context(viewport={"width":390,"height":844} if VP=="tel" else {"width":1280,"height":900},has_touch=VP=="tel",is_mobile=VP=="tel",service_workers="block",locale="fr-FR",permissions=["geolocation","clipboard-read","clipboard-write"],geolocation={"latitude":53.0,"longitude":-9.3},accept_downloads=True)
        c.route(lambda u:"127.0.0.1" not in u,mock); pg=c.new_page(); pg.errs=[]; pg.dl=[]; pg.answer="motif test"
        pg.on("pageerror",lambda e:pg.errs.append("JS "+str(e)[:160])); pg.on("dialog",lambda d:(pg.dl.append(d.message),d.accept(pg.answer) if d.type=="prompt" else d.accept()))
        pg.on("response",lambda r:pg.errs.append(f"HTTP {r.status} {r.request.method} {r.url[len(B):][:120]}") if r.status>=400 and B in r.url else None)
        if email:
            pg.goto(U+"account.html"); pg.wait_for_selector("[name=email]"); pg.fill("[name=email]",email); pg.fill("[name=pw]","motdepasse1"); pg.click("form [type=submit]"); pg.wait_for_selector("[data-form=profile]")
        return pg
    W=lambda pg,ms=900:pg.wait_for_timeout(ms)
    def clean(pg,name): ck("aucune erreur : "+name,not pg.errs,pg.errs[:3]); pg.errs.clear()
    # ---------- inscription ----------
    print("INSCRIPTION / CONNEXION"); pg=ctx(None); pg.goto(U+"account.html"); W(pg)
    pg.click("[data-tab=up]"); pg.fill("[name=name]","Test"); pg.fill("[name=email]","nouveau@example.com"); pg.fill("[name=pw]","motdepasse1"); pg.click(".auth-form [type=submit]"); W(pg); ck("inscription : message « regarde tes e-mails »",pg.locator(".ok-msg, .note, .auth").first.inner_text().count("mail")>0 or "e-mail" in pg.locator("#account-app").inner_text().lower(),pg.locator("#account-app").inner_text()[:200])
    pg.goto(U+"account.html"); W(pg); pg.fill("[name=email]","nouveau@example.com"); pg.fill("[name=pw]","motdepasse1"); pg.click("form [type=submit]"); W(pg); ck("e-mail pas confirmé : message + bouton renvoyer",pg.locator("[data-act=resend]").count()==1); pg.errs.clear(); pg.click("[data-act=resend]"); W(pg); ck("renvoyer l'e-mail",pg.locator(".ok-msg").count()==1)
    pg.fill("[name=email]","canidrone@gmail.com"); pg.fill("[name=pw]","mauvaismdp"); pg.click("form [type=submit]"); W(pg); ck("mauvais mot de passe : message",pg.locator(".err").count()>=1); pg.errs.clear()
    pg.click("[data-act=forgot]"); W(pg,300); ck("mot de passe oublié : écran",pg.locator("#account-app form [name=email]").count()==1); pg.fill("#account-app [name=email]","canidrone@gmail.com"); pg.click("#account-app form [type=submit]"); W(pg); ck("mot de passe oublié : confirmation",pg.locator(".ok-msg").count()>=1 or "mail" in pg.locator("#account-app").inner_text(),pg.locator("#account-app").inner_text()[:150]); clean(pg,"connexion")
    pg.goto(U+"account.html?next=spots.html"); W(pg); pg.fill("[name=email]","canidrone@gmail.com"); pg.fill("[name=pw]","motdepasse1"); pg.click("form [type=submit]"); W(pg,1500); ck("après connexion, retour à la page d'avant","spots.html" in pg.url,pg.url)
    # ---------- compte ----------
    print("COMPTE"); pg=ctx("canidrone@gmail.com"); pg.errs.clear(); A="#account-app "
    f=A+"[data-form=profile] "; pg.fill(f+"[name=display_name]","Arnould M"); pg.select_option(f+"[name=residence]","FR"); pg.click(f+"[type=submit]"); W(pg); ck("profil enregistré",q("select display_name||residence from profiles p join auth.users u on u.id=p.id where email like 'canidrone%'")=="Arnould MFR"); ck("pseudo public mis à jour",q("select display_name from pilots where handle='arnould'")=="Arnould M"); ck("profil : message visible",pg.locator(".ok-msg").count()==1)
    n0=pg.locator("[data-del-drone]").count(); f=A+"[data-form=drone] "; pg.select_option(f+"[name=model]","dji-mini-4-pro"); pg.click(f+"[type=submit]"); W(pg); ck("ajout d'un drone",pg.locator("[data-del-drone]").count()==n0+1)
    pg.select_option(f+"[name=model]","manual"); pg.fill(f+"[name=name]","FPV maison"); pg.fill(f+"[name=w]","600"); pg.click(f+"[type=submit]"); W(pg); ck("ajout d'un drone à la main",pg.locator("[data-del-drone]").count()==n0+2,pg.errs)
    pg.locator("[data-del-drone]").last.click(); W(pg); ck("suppression d'un drone",pg.locator("[data-del-drone]").count()==n0+1)
    n0=pg.locator("[data-del-cert]").count(); f=A+"[data-form=cert] "; pg.select_option(f+"[name=type]","EU A2"); pg.fill(f+"[name=number]","X1"); pg.fill(f+"[name=expires]","2030-01-01"); pg.click(f+"[type=submit]"); W(pg); ck("ajout certificat",pg.locator("[data-del-cert]").count()==n0+1)
    pg.click(f+"[type=submit]"); W(pg); ck("certificat sans numéro ni date",pg.locator("[data-del-cert]").count()==n0+2,pg.locator(A+".err").all_inner_texts()); pg.locator("[data-del-cert]").last.click(); W(pg); ck("suppression certificat",pg.locator("[data-del-cert]").count()==n0+1)
    f=A+"[data-form=email] "; pg.fill(f+"[name=email]","autre@example.com"); pg.click(f+"[type=submit]"); W(pg); ck("changer d'e-mail : message",pg.locator(".sec-msg").is_visible() or pg.locator(".banner.ok, .note").count()>0)
    f=A+"[data-form=password] "; pg.fill(f+"[name=pw]","motdepasse1"); pg.fill(f+"[name=pw2]","different1"); pg.click(f+"[type=submit]"); W(pg,400); ck("mots de passe différents : message",pg.locator(".sec-msg.err").is_visible()); pg.fill(f+"[name=pw]","motdepasse1"); pg.fill(f+"[name=pw2]","motdepasse1"); pg.click(f+"[type=submit]"); W(pg); ck("changer le mot de passe",pg.locator(".sec-msg.ok-msg").is_visible())
    with pg.expect_download() as d: pg.click("[data-act=export]")
    ck("télécharger mes données",d.value.suggested_filename.endswith(".json"),d.value.suggested_filename)
    pg.click("[data-act=delete]"); W(pg,200); ck("supprimer le compte : demande confirmation",pg.locator("[data-act=confirm-delete]").is_visible()); pg.click("[data-act=cancel-delete]"); W(pg,200); ck("annuler la suppression",pg.locator("[data-act=confirm-delete]").count()==0)
    clean(pg,"compte")
    # ---------- accueil ----------
    print("ACCUEIL"); pg.goto(U+"index.html"); W(pg,1500); I=".home-search input"; ck("plus de « Ma situation »",pg.locator("[data-view]").count()==0); pg.click(".home-search .btn"); W(pg,200); ck("recherche vide : le curseur va dans la case",pg.evaluate("document.activeElement.name")=="q")
    pg.fill(I,"japo"); W(pg,300); pg.locator("#ms-sugg li").first.dispatch_event("pointerdown"); W(pg,1200); ck("recherche → page du pays","countries/japan.html" in pg.url,pg.url)
    pg.goto(U+"index.html"); W(pg,900); pg.fill(I,"bali"); pg.keyboard.press("Enter"); W(pg,1000); ck("« bali » + Entrée → Indonésie","indonesia" in pg.url,pg.url)
    pg.goto(U+"index.html"); W(pg,900); pg.fill(I,"zzzzz"); pg.click(".home-search .btn"); W(pg,300); ck("pays inconnu : message",pg.locator("#ms-sugg li.none").is_visible())
    pg.goto(U+"index.html"); W(pg,1500); c=pg.locator("canvas.globe"); c.scroll_into_view_if_needed(); bx=c.bounding_box(); c.click(position={"x":bx["width"]*.5,"y":bx["height"]*.62}); W(pg,500); ck("clic sur le globe : panneau",pg.locator(".map-panel").is_visible()); 
    pg.locator(".map-panel .x").click(); W(pg,200); ck("× du panneau",not pg.locator(".map-panel").is_visible())
    pg.locator("nav a[href*='planner']").click(); W(pg,1500); ck("menu Où partir",pg.locator(".pl-row").count()>=12); pg.goto(U+"index.html"); W(pg,900)
    pg.locator(".all-countries summary").click(); W(pg,200); pg.locator(".all-countries a").first.click(); W(pg,900); ck("liste de tous les pays → page pays","/countries/" in pg.url); clean(pg,"accueil")
    # ---------- page pays ----------
    print("PAGE PAYS"); pg.goto(U+"countries/japan.html"); W(pg,1500); d=pg.locator("details#more"); ck("« En savoir plus » fermé au départ",d.get_attribute("open") is None); d.locator("> summary").click(); W(pg,200); ck("« En savoir plus » s'ouvre",d.get_attribute("open") is not None and d.locator("h2").first.is_visible())
    for tab in ("question","exp"): pg.locator(f"#community [data-tab={tab}]").click(); W(pg,500)
    pg.locator("#community [data-open]").click(); W(pg,400); f=pg.locator("#community form.sc-form"); f.locator("[name=trip_month]").fill("2026-04"); f.locator("[name=body]").fill("Douane sans problème."); f.locator("[type=submit]").click(); W(pg,1200); ck("publier un retour d'expérience",q("select count(*) from posts where body='Douane sans problème.'")=="1",pg.dl[-1:])
    pg.locator("#community [data-tab=question]").click(); W(pg,500); pg.locator("#community [data-open]").click(); W(pg,300); f=pg.locator("#community form.sc-form"); f.locator("[name=title]").fill("Quel délai ?"); f.locator("[type=submit]").click(); W(pg,1200); ck("poser une question",q("select count(*) from posts where title='Quel délai ?'")=="1",pg.dl[-1:])
    pg.locator("#community [data-replies]").last.click(); W(pg,700); r=pg.locator("#community form.sc-reply"); r.locator("textarea").fill("3 semaines"); r.locator("button").click(); W(pg,1200); ck("répondre à une question",q("select count(*) from posts where body='3 semaines' and kind='answer'")=="1",pg.dl[-1:])
    pg.locator("#community [data-replies]").last.click(); W(pg,300); ck("refermer les réponses",pg.locator("#community .sc-thread:visible").count()==0)
    pg.locator("[data-rule-report]").first.click(); W(pg,300); m=pg.locator("form.rr-form"); m.locator("[name=message]").fill("Le lien ne marche plus"); m.locator("[type=submit]").click(); W(pg,900); ck("signaler une erreur de règle",q("select count(*) from rule_reports where message like 'Le lien%'")=="1"); pg.locator(".fl-modal-x").click(); W(pg,200); ck("fermer la fenêtre",pg.locator(".fl-modal-x").count()==0)
    g=pg.locator("[data-guide]"); cb=g.locator("input[type=checkbox]:visible").first; cb.check(); W(pg,200); pg.reload(); W(pg,1400); ck("case cochée gardée après rechargement",pg.locator("[data-guide] input[type=checkbox]:visible").first.is_checked()); clean(pg,"page pays")
    # ---------- retours de pilotes ----------
    print("RETOURS"); pg.goto(U+"countries/japan.html"); W(pg,1300); l=pg.locator("#community [data-like]").last; n=int(l.locator("b").inner_text()); l.click(); W(pg,500); ck("utile",int(l.locator("b").inner_text())==n+1); l.click(); W(pg,500); ck("retirer utile",int(l.locator("b").inner_text())==n)
    pg.locator("#community [data-del]").first.click(); W(pg,900); ck("supprimer son retour",q("select count(*) from posts where body='Douane sans problème.'")=="0"); rp=pg.locator("#community [data-report]").first; rp.click(); W(pg,700); ck("signaler un retour",rp.is_disabled(),pg.errs); ck("aucun lien vers un profil",pg.locator("a[href*='pilot.html'],a[href*='feed.html']").count()==0); clean(pg,"retours")
    pn=ctx("sanspseudo@example.com"); pn.goto(U+"countries/malta.html"); W(pn,1300); pn.locator("#community [data-tab=question]").click(); W(pn,400); pn.locator("#community [data-open]").click(); W(pn,300); f=pn.locator("#community form.sc-form"); f.locator("[name=title]").fill("Vent à Gozo ?"); f.locator("[type=submit]").click(); W(pn,700); m=pn.locator(".fl-modal form"); ck("première fois : on demande un pseudo",m.is_visible()); m.locator("[name=nick]").fill("Marie FPV"); m.locator("[type=submit]").click(); W(pn,1500); ck("question publiée avec le pseudo",q("select display_name from pilots p join posts x on x.user_id=p.user_id where title='Vent à Gozo ?'")=="Marie FPV",(pn.errs,q("select handle from pilots"))); ck("pseudo affiché","Marie FPV" in pn.locator("#community").inner_text()); clean(pn,"pseudo")
    # drone gardé d'une page à l'autre sans compte
    pv=ctx(None); pv.goto(U+"countries/malta.html"); W(pv,1200); pv.select_option("[data-checker] [name=drone]","m:dji-mavic-3-pro"); pv.select_option("[data-checker] [name=res]","BE"); W(pv,300); pv.goto(U+"countries/japan.html"); W(pv,1200); ck("drone et pays de résidence gardés d'une page à l'autre",pv.locator("[data-checker] [name=drone]").input_value()=="m:dji-mavic-3-pro" and pv.locator("[data-checker] [name=res]").input_value()=="BE")
    # ---------- spots ----------
    print("SPOTS"); pg.goto(U+"spots.html"); W(pg,1500); side=pg.locator(".spots-side"); mp=pg.locator("#spotmap")
    def tap(x,y): mp.scroll_into_view_if_needed(); mp.click(position={"x":x,"y":y})
    box=mp.bounding_box(); tap(box["width"]*.5,box["height"]*.5); W(pg,1500); t=side.inner_text(); ck("toucher la carte : « Cet endroit »","Cet endroit" in t,t[:120]); ck("toucher la carte : règles du pays",side.locator(".rules-box").count()==1)
    pg.locator(".leaflet-control-zoom-in").click(); W(pg,800); ck("zoomer ne referme pas la fiche","Cet endroit" in side.inner_text()); side.locator("[data-act=list]").click(); W(pg,300); ck("retour à la liste","Cet endroit" not in side.inner_text())
    pg.fill(".sb-search input","dublin"); W(pg,500); pg.locator("#sb-sugg li").first.dispatch_event("mousedown"); W(pg,900); pg.fill(".sb-search input","zzzzqq"); pg.keyboard.press("Enter"); W(pg,700); ck("recherche sans résultat : message",side.locator(".err").count()==1); 
    pg.click("[data-act=near]"); W(pg,1500); ck("près de moi","Cliffs of Moher" in side.inner_text(),side.inner_text()[:200]); side.locator("[data-act=clearnear]").click(); W(pg,300)
    fb=pg.locator(".spots-bar [data-act=filters]"); fb.click(); W(pg,200); ck("filtres : ouverts",pg.locator(".spots-filters").is_visible()); pg.select_option(".spots-filters [name=type]","beach"); W(pg,300); ck("filtre actif affiché","1" in fb.inner_text(),fb.inner_text()); pg.locator(".spots-filters [data-act=resetfilters]").click(); W(pg,200); fb.click(); W(pg,200); ck("filtres : refermés",not pg.locator(".spots-filters").is_visible())
    pg.fill(".sb-search input","cliffs"); W(pg,500); pg.locator("#sb-sugg li").first.dispatch_event("mousedown"); W(pg,1300); ck("ouvrir un spot","Cliffs of Moher" in side.inner_text())
    side.locator("[data-act=like]").click(); W(pg,1000); ck("aimer un spot",q("select count(*) from likes")=="1",pg.errs); side.locator("[data-act=fav]").click(); W(pg,1000); ck("enregistrer un spot",q("select count(*) from favorites")=="1"); side.locator(".comment-form input").fill("Magnifique"); side.locator(".comment-form button").click(); W(pg,1000); ck("commenter","Magnifique" in side.inner_text())
    ck("pas de bouton « ajouter des photos » sur le spot d'un autre",side.locator("[data-act=photos]").count()==0)
    side.locator("[data-act=share]").click(); W(pg,200); ck("partager : ouvert",side.locator(".share-box").is_visible()); side.locator("[data-act=copylink]").click(); W(pg,200); ck("copier le lien","copié" in side.locator("[data-act=copylink]").inner_text()); side.locator("[data-act=share]").click(); W(pg,200); ck("partager : refermé",not side.locator(".share-box").is_visible())
    side.locator("details.report summary").click(); side.locator("[data-report=wrong]").click(); W(pg,700); ck("signaler un spot",side.locator("details.report button").count()==0 and q("select count(*) from reports where reason='wrong'")!="0",side.locator(".err").all_inner_texts())
    pg.click(".spots-bar [data-act=add]"); W(pg,200); ck("ajouter un spot : consigne",pg.locator(".place-hint").is_visible()); pg.click(".spots-bar [data-act=add]"); W(pg,200); ck("ajouter : reclic annule",not pg.locator(".place-hint").is_visible()); pg.click(".spots-bar [data-act=add]"); tap(box["width"]*.6,box["height"]*.6); W(pg,900); dl=pg.locator("dialog.spot-dialog"); ck("formulaire du spot ouvert",dl.is_visible()); dl.locator("button[value=cancel]").click(); W(pg,300); ck("annuler le formulaire",not dl.is_visible())
    pg.click(".spots-bar [data-act=add]"); tap(box["width"]*.6,box["height"]*.6); W(pg,900); dl.locator("[name=title]").fill("Phare de Doolin"); dl.locator("[name=photos]").set_input_files(["/home/claude/e2e/photo.jpg"]); dl.locator("button[value=ok]").click(); W(pg,2000); ck("publier un spot avec photo",q("select count(*) from spots s join spot_photos p on p.spot_id=s.id where title='Phare de Doolin'")=="1",(pg.errs,dl.locator(".err").all_inner_texts() if dl.is_visible() else "")); ck("fiche du nouveau spot","Phare de Doolin" in side.inner_text()); side.locator("[data-act=photos]").set_input_files("/home/claude/e2e/photo.jpg"); W(pg,1500); ck("ajouter une photo à son spot",side.locator(".gallery img").count()==2,pg.errs)
    pg.click(".spots-bar [data-act=add]"); tap(box["width"]*.4,box["height"]*.6); W(pg,900); pg.keyboard.press("Escape"); W(pg,900); ck("Échap ne publie rien",q("select count(*) from spots where title='Phare de Doolin' or title=''")=="1"); clean(pg,"spots")
    # ---------- admin ----------
    print("ADMIN"); pg.goto(U+"admin.html"); W(pg,1500)
    for tb in pg.locator(".adm-tabs [data-tab]").evaluate_all("x=>x.map(y=>y.dataset.tab)"): pg.locator(f".adm-tabs [data-tab={tb}]").click(); W(pg,800); ck("onglet "+tb,len(pg.locator("[data-body]").inner_text())>20 and pg.locator("[data-body] .sc-err:visible").count()==0,pg.locator("[data-body]").inner_text()[:100])
    pg.locator(".adm-tabs [data-tab=reports]").click(); W(pg,800); n=pg.locator("[data-md-ok]").count(); ck("signalements visibles (posts et spots)",n>=2,n); pg.locator("[data-md-ok^=spot]").first.click(); W(pg,900); ck("remettre un spot",pg.locator("[data-md-ok]").count()==n-1)
    pg.locator(".adm-tabs [data-tab=rules]").click(); W(pg,800); n=int(q("select count(*) from rule_reports where status='new'")); pg.locator("[data-to=done]").first.click(); W(pg,800); ck("erreur traitée",int(q("select count(*) from rule_reports where status='new'"))==n-1); 
    for s in ("done","rejected","new"): pg.locator(f"[data-s={s}]").click(); W(pg,400)
    pg.locator(".adm-tabs [data-tab=content]").click(); W(pg,900); pg.locator("[data-body] [data-a=hide]").first.click(); W(pg,700); ck("masquer un post",int(q("select count(*) from posts where hidden"))==1); pg.locator("[data-body] [data-a=show]").first.click(); W(pg,700); ck("remettre visible",q("select count(*) from posts where hidden")=="0")
    for ty in ("spot","comment","post"): pg.locator("[data-body] form [name=type]").select_option(ty); W(pg,600); ck("contenu : "+ty,pg.locator("[data-body] .adm-item").count()>0)
    pg.locator("[data-body] [data-a=del]").first.click(); W(pg,300); pg.locator(".adm-modal [data-no]").click(); W(pg,200); ck("supprimer : annuler",pg.locator(".adm-modal").count()==0)
    pg.locator(".adm-tabs [data-tab=users]").click(); W(pg,900); row=pg.locator(".adm-row",has_text="pilote2"); row.locator("[data-a=ban]").click(); W(pg,300); pg.locator(".adm-modal [data-ok]").click(); W(pg,900); ck("bloquer un compte",q("select count(*) from bans")=="1"); pg.locator(".adm-row",has_text="pilote2").locator("[data-a=unban]").click(); W(pg,900); ck("débloquer",q("select count(*) from bans")=="0")
    pg.locator(".adm-row",has_text="nouveau@").locator("[data-a=del]").click(); W(pg,300); pg.locator(".adm-modal [data-val]").fill("nouveau@example.com"); pg.locator(".adm-modal [data-ok]").click(); W(pg,1000); ck("supprimer un compte",q("select count(*) from auth.users where email like 'nouveau%'")=="0")
    pg.locator(".adm-tabs [data-tab=banner]").click(); W(pg,700); bf=pg.locator("[data-body] form"); print("     champs bandeau:",bf.locator("[name]").evaluate_all("x=>x.map(y=>y.name)")); 
    bf.locator("[name=fr]").fill("Message test"); bf.locator("[name=en]").fill("Test message"); 
    ac=bf.locator("[name=active]"); ac.check() if ac.count() else None
    bf.locator("[type=submit]").first.click(); W(pg,900); ck("bandeau enregistré",pg.locator(".banner.ok:visible").count()==1); pg.goto(U+"index.html"); W(pg,1500); ck("bandeau affiché sur le site",pg.locator(".site-banner").count()==1); pg.locator(".sb-x").click(); W(pg,200); ck("fermer le bandeau",pg.locator(".site-banner").count()==0); clean(pg,"admin")
    q("update site_settings set value=jsonb_set(value,'{active}','false') where key='banner'")
    # ---------- déconnexion, suppression ----------
    print("FIN"); pg2=ctx("pilote2@example.com"); pg2.goto(U+"admin.html"); W(pg2,1200); ck("admin refusé aux autres comptes",pg2.locator(".adm-tabs").count()==0); pg2.goto(U+"account.html"); W(pg2,1200); pg2.click("[data-act=out]"); W(pg2,700); ck("se déconnecter",pg2.locator("[data-tab=in]").count()==1)
    clean(pg2,"fin"); b.close()
print(f"\n{N} vérifications, {len(bad)} à corriger:",bad)
