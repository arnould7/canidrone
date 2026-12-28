import json, sys, subprocess
from playwright.sync_api import sync_playwright
from PIL import Image
im=Image.effect_noise((2400,1500),80).convert("RGB"); ex=im.getexif(); ex[0x010F]="DJI"; im.save("/home/claude/e2e/drone.jpg",quality=80,exif=ex)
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
    pg.goto(U+"account.html?next=planner.html"); W(pg); pg.fill("[name=email]","canidrone@gmail.com"); pg.fill("[name=pw]","motdepasse1"); pg.click("form [type=submit]"); W(pg,1500); ck("après connexion, retour à la page d'avant","planner.html" in pg.url,pg.url)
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
    print("ACCUEIL"); I="#home-search [name=q]"; pg.goto(U+"index.html"); W(pg,1500); pg.click("#home-search [type=submit]"); W(pg,200); ck("recherche vide : le curseur va dans la case",pg.evaluate("document.activeElement.name")=="q")
    pg.fill(I,"japo"); W(pg,300); pg.locator("#ms-sugg li").first.click(); W(pg,1200); ck("recherche → page du pays","countries/japan.html" in pg.url,pg.url)
    pg.goto(U+"index.html"); W(pg,900); pg.fill(I,"bali"); pg.keyboard.press("Enter"); W(pg,1000); ck("« bali » + Entrée → Indonésie","indonesia" in pg.url,pg.url)
    pg.goto(U+"index.html"); W(pg,900); pg.fill(I,"zzzzz"); pg.click("#home-search [type=submit]"); W(pg,500); ck("pays inconnu : message",pg.locator("#ms-sugg li.none").is_visible())
    pg.goto(U+"index.html"); W(pg,1500); c=pg.locator("#worldmap canvas"); c.scroll_into_view_if_needed(); bx=c.bounding_box()
    pc=VP=="pc"
    for dx,dy in ([(.72,.45),(.75,.35),(.7,.55),(.78,.6),(.68,.4)] if pc else [(.5,.45),(.5,.35),(.45,.55),(.55,.6),(.4,.4)]):
        c.click(position={"x":bx["width"]*dx,"y":bx["height"]*dy}); W(pg,500)
        if pg.locator("#pick .x").count(): break
    ck("clic sur le globe : panneau",pg.locator("#pick .x").is_visible()); pg.locator("#pick .x").click(); W(pg,200); ck("× du panneau",pg.locator("#pick .x").count()==0)
    pg.locator("nav a[href*='planner']:visible").first.click(); W(pg,1500); ck("menu Où partir",pg.locator(".pl-row").count()>=12); pg.goto(U+"index.html"); W(pg,900)
    pg.locator("#countries a[href*='countries/']:visible").first.click(); W(pg,900); ck("liste de tous les pays → page pays","/countries/" in pg.url); clean(pg,"accueil")
    # ---------- voyage ----------
    print("VOYAGE"); pg.goto(U+"trip.html?c=FR,JP"); W(pg,1500); ck("voyage : deux pays",pg.locator("[data-guide], .stages").count()>=1 and pg.locator("input[type=checkbox]:visible").count()>=2); clean(pg,"voyage")
    # ---------- page pays ----------
    print("PAGE PAYS"); pg.goto(U+"countries/japan.html"); W(pg,1500); d=pg.locator("#more details.acc").first; ck("« En savoir plus » fermé au départ",d.get_attribute("open") is None); d.locator("> summary").click(); W(pg,300); ck("« En savoir plus » s'ouvre",d.get_attribute("open") is not None); pg.locator("#community").scroll_into_view_if_needed(); W(pg,900)
    for tab in ("question","exp"): pg.locator(f"#community [data-tab={tab}]").click(); W(pg,500)
    pg.locator("#community [data-open]").click(); W(pg,400); f=pg.locator("#community form.sc-form"); f.locator("[name=trip_month]").fill("2026-04"); f.locator("[name=body]").fill("Douane sans problème."); f.locator("[name=customs]").select_option("smooth")
    open("/home/claude/e2e/faux.jpg","w").write("pas une image"); f.locator("[name=photo]").set_input_files("/home/claude/e2e/faux.jpg"); W(pg,400); ck("photo illisible : message",("illisible" in f.locator(".sc-prev").inner_text() or "cannot be read" in f.locator(".sc-prev").inner_text()) and f.locator("[name=photo]").evaluate("e=>e.files.length")==0,f.locator(".sc-prev").inner_text())
    f.locator("[name=photo]").set_input_files("/home/claude/e2e/drone.jpg"); W(pg,600); ck("aperçu de la photo",f.locator(".sc-prev img").is_visible()); pg.screenshot(path="/tmp/exp_"+VP+".png"); f.locator(".sc-prev .x").click(); W(pg,200); ck("retirer la photo",f.locator("[name=photo]").evaluate("e=>e.files.length")==0 and not f.locator(".sc-prev").is_visible()); f.locator("[name=photo]").set_input_files("/home/claude/e2e/drone.jpg"); W(pg,400)
    f.locator("[type=submit]").click(); W(pg,2200); ck("publier un retour avec photo",q("select count(*) from posts where body='Douane sans problème.' and photo_path is not null")=="1",(pg.dl[-1:],pg.errs)); im=pg.locator("#community img.sc-photo").first; ck("la photo s'affiche",im.count()==1 and im.evaluate("e=>e.complete&&e.naturalWidth>0")); im.scroll_into_view_if_needed(); W(pg,300); pg.screenshot(path="/tmp/exp2_"+VP+".png")
    import glob,os; ph=max(glob.glob("/home/claude/e2e/files/*"),key=os.path.getmtime); from PIL import Image as I2; z=I2.open(ph); ck("photo réduite et sans position GPS",max(z.size)==1600 and not z.getexif(),(z.size,dict(z.getexif())))
    pg.locator("#community [data-tab=question]").click(); W(pg,500); pg.locator("#community [data-open]").click(); W(pg,300); f=pg.locator("#community form.sc-form"); f.locator("[name=title]").fill("Quel délai ?"); f.locator("[type=submit]").click(); W(pg,1200); ck("poser une question",q("select count(*) from posts where title='Quel délai ?'")=="1",pg.dl[-1:])
    pg.locator("#community [data-replies]").last.click(); W(pg,700); r=pg.locator("#community form.sc-reply"); r.locator("textarea").fill("3 semaines"); r.locator("button").click(); W(pg,1200); ck("répondre à une question",q("select count(*) from posts where body='3 semaines' and kind='answer'")=="1",pg.dl[-1:])
    pg.locator("#community [data-replies]").last.click(); W(pg,300); ck("refermer les réponses",pg.locator("#community .sc-thread:visible").count()==0)
    pg.locator("[data-rule-report]").first.click(); W(pg,300); m=pg.locator("form.rr-form"); m.locator("[name=message]").fill("Le lien ne marche plus"); m.locator("[type=submit]").click(); W(pg,900); ck("signaler une erreur de règle",q("select count(*) from rule_reports where message like 'Le lien%'")=="1"); pg.locator(".fl-modal-x").click(); W(pg,700); ck("fermer la fenêtre",pg.locator(".fl-modal-x").count()==0)
    g=pg.locator("[data-guide]"); cb=g.locator("input[type=checkbox]:visible").first; cb.check(); W(pg,200); pg.reload(); W(pg,1400); ck("case cochée gardée après rechargement",pg.locator(".stages input[type=checkbox]:visible").first.is_checked()); clean(pg,"page pays")
    # ---------- retours de pilotes ----------
    print("RETOURS"); pg.goto(U+"countries/japan.html"); W(pg,1300); l=pg.locator("#community [data-like]").last; n=int(l.locator("b").inner_text()); l.click(); W(pg,500); ck("utile",int(l.locator("b").inner_text())==n+1); l.click(); W(pg,500); ck("retirer utile",int(l.locator("b").inner_text())==n)
    pg.locator("#community [data-del]").first.click(); W(pg,400); pg.click(".fl-modal [data-yes]"); W(pg,900); ck("supprimer son retour",q("select count(*) from posts where body='Douane sans problème.'")=="0"); rp=pg.locator("#community [data-report]").first; rp.click(); W(pg,400); pg.fill(".fl-modal [name=v]","pub"); pg.click(".fl-modal form [type=submit]"); W(pg,800); ck("signaler un retour",rp.is_disabled(),pg.errs); ck("aucun lien vers un profil",pg.locator("a[href*='pilot.html'],a[href*='feed.html']").count()==0); clean(pg,"retours")
    pn=ctx("sanspseudo@example.com"); pn.goto(U+"countries/malta.html"); W(pn,1300); pn.locator("#community [data-tab=question]").click(); W(pn,400); pn.locator("#community [data-open]").click(); W(pn,300); f=pn.locator("#community form.sc-form"); f.locator("[name=title]").fill("Vent à Gozo ?"); f.locator("[type=submit]").click(); W(pn,700); m=pn.locator(".fl-modal form"); ck("première fois : on demande un pseudo",m.is_visible()); m.locator("[name=nick]").fill("Marie FPV"); m.locator("[type=submit]").click(); W(pn,1500); ck("question publiée avec le pseudo",q("select display_name from pilots p join posts x on x.user_id=p.user_id where title='Vent à Gozo ?'")=="Marie FPV",(pn.errs,q("select handle from pilots"))); ck("pseudo affiché","Marie FPV" in pn.locator("#community").inner_text()); clean(pn,"pseudo")
    # drone gardé d'une page à l'autre sans compte
    pv=ctx(None); pv.goto(U+"countries/malta.html"); W(pv,1200); pv.select_option("[data-checker] [name=drone]","m:dji-mavic-3-pro"); pv.select_option("[data-checker] [name=res]","BE"); W(pv,300); pv.goto(U+"countries/japan.html"); W(pv,1200); ck("drone et pays de résidence gardés d'une page à l'autre",pv.locator("[data-checker] [name=drone]").input_value()=="m:dji-mavic-3-pro" and pv.locator("[data-checker] [name=res]").input_value()=="BE")
    # ---------- admin ----------
    print("ADMIN"); pg.goto(U+"admin.html"); W(pg,1500)
    for tb in pg.locator(".adm-tabs [data-tab]").evaluate_all("x=>x.map(y=>y.dataset.tab)"): pg.locator(f".adm-tabs [data-tab={tb}]").click(); W(pg,1400); ck("onglet "+tb,len(pg.locator("[data-body]").inner_text())>15 and (tb=="agent" or pg.locator("[data-body] .sc-err:visible").count()==0),pg.locator("[data-body]").inner_text()[:100])
    pg.locator(".adm-tabs [data-tab=reports]").click(); W(pg,800); n=pg.locator("[data-md-ok]").count(); ck("signalements visibles",n>=1,n); pg.locator("[data-md-ok]").first.click(); W(pg,900); ck("remettre un message",pg.locator("[data-md-ok]").count()==n-1)
    pg.locator(".adm-tabs [data-tab=rules]").click(); W(pg,800); n=int(q("select count(*) from rule_reports where status='new'")); pg.locator("[data-to=done]").first.click(); W(pg,800); ck("erreur traitée",int(q("select count(*) from rule_reports where status='new'"))==n-1); 
    for s in ("done","rejected","new"): pg.locator(f"[data-s={s}]").click(); W(pg,400)
    pg.locator(".adm-tabs [data-tab=content]").click(); W(pg,900); pg.locator("[data-body] [data-a=hide]").first.click(); W(pg,700); ck("masquer un post",int(q("select count(*) from posts where hidden"))==1); pg.locator("[data-body] [data-a=show]").first.click(); W(pg,700); ck("remettre visible",q("select count(*) from posts where hidden")=="0")
    pg.locator("[data-body] [data-a=del]").first.click(); W(pg,300); pg.locator(".adm-modal [data-no]").click(); W(pg,700); ck("supprimer : annuler",pg.locator(".adm-modal").count()==0)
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
