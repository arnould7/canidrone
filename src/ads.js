/* Ads (Google AdSense), only on the pages where build.py wrote a block (see ad_block there).
   What keeps them discreet:
   - nothing is asked to Google, not even its consent message, until the visitor comes within one screen of a block:
     someone who reads the answer and leaves never meets an ad or a cookie window;
   - the size is chosen here once and its place is already kept free by .ad-box in style.css: nothing moves;
   - a block without an ad (none available, ad blocker, no network) gives its place back. */
(function () {
  const cfg = window.FLYLEGAL_CONFIG || {}, client = "ca-" + cfg.adsenseId;
  const fc = window.googlefc = window.googlefc || {}; fc.callbackQueue = fc.callbackQueue || [];
  let tag;
  const load = () => tag || (tag = new Promise((ok, ko) => {
    const s = document.createElement("script"); s.async = true; s.crossOrigin = "anonymous"; s.onload = ok; s.onerror = ko;
    s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + client; document.head.append(s);
  }));

  const blocks = [...document.querySelectorAll("[data-ad]")];
  // off screen, the block goes away; in view, it stays blank rather than pull the text up under the reader's eyes
  const none = b => { if (b.hidden || b.getBoundingClientRect().top >= innerHeight) b.remove(); else b.classList.add("ad-none"); };
  function fill(b) {
    const wide = matchMedia("(min-width: 800px)").matches, ins = document.createElement("ins"); // same limit as .ad-box
    ins.className = "adsbygoogle"; ins.style.cssText = `display:inline-block;width:${wide ? 728 : 300}px;height:${wide ? 90 : 250}px`;
    ins.dataset.adClient = client; ins.dataset.adSlot = cfg.adSlot;
    new MutationObserver(() => { const s = ins.dataset.adStatus; if (s === "filled") b.classList.add("ad-on"); else if (s) none(b); }).observe(ins, { attributes: true, attributeFilter: ["data-ad-status"] });
    b.querySelector(".ad-box").append(ins);
    load().then(() => (window.adsbygoogle = window.adsbygoogle || []).push({})).catch(() => none(b));
  }
  if (!navigator.onLine) blocks.forEach(none);
  else {
    const near = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { near.unobserve(x.target); fill(x.target); } }), { rootMargin: "0px 0px 100% 0px" });
    blocks.forEach(b => {
      const need = b.dataset.need; if (!need) return near.observe(b);
      // planner and trip: no ad until there is a result to read
      const ready = () => { if (!document.querySelector(need)) return false; b.hidden = false; near.observe(b); return true; };
      if (!ready()) new MutationObserver((_, o) => { if (ready()) o.disconnect(); }).observe(document.getElementById("main"), { childList: true, subtree: true });
    });
  }

  // Privacy page: change one's mind. Google's message only exists where the law asks for it (Europe, United Kingdom, Switzerland)
  const btn = document.querySelector("[data-ad-choices]"); if (!btn) return;
  const msg = document.querySelector("[data-ad-nochoice]");
  btn.onclick = () => {
    msg.hidden = true; btn.disabled = true; let over = false;
    const end = shown => { if (over) return; over = true; clearTimeout(late); btn.disabled = false; msg.hidden = shown; };
    const late = setTimeout(end, 6000, false);
    load().then(() => fc.callbackQueue.push({ CONSENT_API_READY: () => window.__tcfapi("addEventListener", 2, (d, ok) => {
      if (over || !ok || !d || d.gdprApplies === undefined) return;
      if (d.gdprApplies) window.googlefc.showRevocationMessage(); end(!!d.gdprApplies);
    }) })).catch(() => end(false));
  };
})();
