"""Collects sentences built by the checklist script that have no translation yet (serve docs/ on port 8765 first)."""
from playwright.sync_api import sync_playwright
import json
allm=set()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx=b.new_context()
    ctx.add_init_script("window.FL_COLLECT = new Set(); window.__dump = () => [...window.FL_COLLECT];")
    pg=ctx.new_page()
    pg.goto("http://localhost:8765/es/index.html"); pg.wait_for_timeout(1500)
    isos=pg.eval_on_selector("[data-checker] select[name=country]","e=>[...e.options].map(o=>o.value).filter(Boolean)")
    for r in ["FR","US","GB"]:
        pg.select_option("[data-checker] select[name=res]", r)
        for i in isos:
            pg.select_option("[data-checker] select[name=country]", i)
            for d in (["m:dji-neo","m:dji-mini-4-pro","m:dji-air-3s","m:dji-mavic-3-pro","m:dji-inspire-3"] if r=="FR" else ["m:dji-mini-4-pro","m:dji-air-3s"]):
                pg.select_option("[data-checker] select[name=drone]", d)
    pg.wait_for_timeout(300)
    allm.update(pg.evaluate("window.__dump()"))
    print("sample:", [x for x in allm if 'SISANT' in x][:3])
    b.close()
old=set(json.load(open('/home/claude/flylegal/i18n/dynamic_missing.json')))
json.dump(sorted(old|allm), open('/home/claude/flylegal/i18n/dynamic_missing.json','w'), ensure_ascii=False, indent=0)
print("sweep found", len(allm))
