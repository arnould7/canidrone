"""Translates generated English HTML into es/de/it/pt with a dictionary of sentence templates.

A "unit" is a run of text between block tags. Inline tags in the middle of a sentence
(strong, b, em, i, a, br, code, small) stay inside the unit as numbered markers: <1>…</1>, <2/>.
Inside text, country names become {C} and numbers become {N}, so one template covers every country.
The same algorithm runs in the browser (src/i18n.js) for content built by JavaScript.
"""
import html
import json
import re

TAG = re.compile(r"(<[^>]+>)")
NUM = re.compile(r"\d+(?:[.,]\d+)*")
INLINE = {"strong", "b", "em", "i", "a", "br", "code", "small"}
ATTRS = re.compile(r'\b(title|placeholder|aria-label|alt)="([^"]*)"')
META_ATTR = re.compile(r'<meta (?:name|property)="(description|og:title|og:description|twitter:title|twitter:description)" content="([^"]*)"')
MARK = re.compile(r"<(/?)(\d+)(/?)>")
LETTER = re.compile(r"[A-Za-z]")
GLUE = "\u2063"  # invisible: <sentence>GLUE<space or punctuation>GLUE<sentence>, removed from the finished page
GLUED = re.compile(f"({GLUE}[^{GLUE}]*{GLUE})")
SEP = re.compile(r"( – | · | › | ↗$| →$|^📍 )")


class Translator:
    def __init__(self, table, names_en, names_loc, collect=None, drones=(), preps=None):
        """table: {template: translation}; names_en: {iso: English name}; names_loc: {iso: local name}."""
        self.table = table
        self.collect = collect
        by_name = sorted(((n, iso) for iso, n in names_en.items() if n), key=lambda x: -len(x[0]))
        self.name_iso = {n: iso for n, iso in by_name}
        self.preps = preps or {}
        self.names_loc = names_loc
        self.cre = re.compile(r"(?<![\w-])(?<!Transport )(" + "|".join(re.escape(n) for n, _ in by_name) + r")(?![\w-])(?! Diplomatie)")
        ds = sorted(set(drones), key=len, reverse=True)
        self.dre = re.compile(r"(?<![\w-])(" + "|".join(re.escape(d) for d in ds) + r")(?![\w-])") if ds else None

    # ---- one piece of plain text -> template + values
    def _tpl(self, text, vals):
        if self.dre:
            parts = self.dre.split(text)
            if len(parts) > 1:
                return "".join(("{D}", vals.append(("D", p)))[0] if i % 2 else self._tpl_nod(p, vals) for i, p in enumerate(parts))
        return self._tpl_nod(text, vals)

    def _tpl_nod(self, text, vals):
        def c(m):
            vals.append(("C", self.name_iso[m.group(1)]))
            return "\0C\0"
        text = self.cre.sub(c, text)
        parts = re.split(r"(\0C\0)", text)
        out = []
        for p in parts:
            if p == "\0C\0":
                out.append("{C}")
                continue
            def n(m):
                vals.append(("N", m.group(0)))
                return "{N}"
            # keep C order and N order separately but in reading order
            out.append(NUM.sub(n, p))
        return "".join(out)

    def _fill(self, tr, vals):
        cs = [v for k, v in vals if k == "C"]
        ns = [v for k, v in vals if k == "N"]
        ds = [v for k, v in vals if k == "D"]
        if tr.count("{C}") != len(cs) or tr.count("{N}") != len(ns) or tr.count("{D}") != len(ds):
            return None
        ci, ni, di = iter(cs), iter(ns), iter(ds)

        def cname(m):
            iso = next(ci)
            w = m.group(1)
            if w and iso in self.preps and w.strip().lower() in self.preps[iso]:
                p = self.preps[iso][w.strip().lower()]
                return (p[0].upper() + p[1:]) if w[0].isupper() else p
            return (w or "") + self.names_loc.get(iso, "")
        tr = re.sub(r"(\b(?:em|de|in|di|von|Em|De|In|Di|Von) )?\{C\}", cname, tr)
        tr = re.sub(r"\{D\}", lambda m: next(di), tr)
        return re.sub(r"\{N\}", lambda m: next(ni), tr)

    def _lookup(self, tpl):
        """Exact sentence, else part by part around ' – ', ' · ', ' › ' and a final arrow (names of official sites stay as they are)."""
        tr = self.table.get(tpl)
        if tr is not None:
            return tr
        if GLUE in tpl:  # several sentences put together by build.py (see glue()): each one is translated on its own
            segs = GLUED.split(tpl)
            return "".join(sg if i % 2 else (self._lookup(sg) if LETTER.search(sg) else None) or sg for i, sg in enumerate(segs))
        if "{C}" in tpl and not LETTER.search(tpl.replace("{C}", "")):
            return tpl
        if not SEP.search(tpl):
            if self.collect is not None:
                self.collect.add(tpl)
            return None
        segs = SEP.split(tpl)
        out, hit = [], False
        for i, sg in enumerate(segs):
            if i % 2 or not LETTER.search(sg) or MARK.search(sg):
                out.append(sg)
                continue
            t = self.table.get(sg.strip())
            if t is None:
                if self.collect is not None:
                    self.collect.add(sg.strip())
                out.append(sg)
            else:
                hit = True
                out.append(sg[: len(sg) - len(sg.lstrip())] + t + sg[len(sg.rstrip()):])
        return "".join(out) if hit else None

    def tr_plain(self, s):
        """Translate plain (unescaped) text; returns None when unknown."""
        core = s.strip()
        if len(core) < 2 or not LETTER.search(core):
            return None
        vals = []
        tpl = self._tpl(core, vals)
        tr = self._lookup(tpl)
        if tr is None:
            return None
        out = self._fill(tr, vals)
        if out is None:
            return None
        lead = s[: len(s) - len(s.lstrip())]
        trail = s[len(s.rstrip()):]
        return lead + out + trail

    def _attr(self, tag):
        def a(m):
            t = self.tr_plain(html.unescape(m.group(2)))
            return m.group(0) if t is None else f'{m.group(1)}="{html.escape(t, quote=True)}"'
        tag = ATTRS.sub(a, tag)
        def meta(m):
            t = self.tr_plain(html.unescape(m.group(2)))
            return m.group(0) if t is None else m.group(0).replace(f'content="{m.group(2)}"', f'content="{html.escape(t, quote=True)}"')
        return META_ATTR.sub(meta, tag)

    def _unit(self, parts):
        """parts: list of ('t', text) / ('m', marker, original tag)."""
        if not any(p[0] == "t" and LETTER.search(p[1]) for p in parts):
            return "".join(p[1] if p[0] == "t" else p[2] for p in parts)
        vals, tpl, tags = [], [], {}
        for p in parts:
            if p[0] == "t":
                txt = html.unescape(p[1])
                if "<" in txt or "{" in txt:
                    return "".join(q[1] if q[0] == "t" else q[2] for q in parts)
                tpl.append(self._tpl(txt, vals))
            else:
                tpl.append(p[1])
                tags[p[1]] = p[2]
        full = "".join(tpl)
        core = full.strip()
        tr = self._lookup(core) if not MARK.search(core) else self.table.get(core)
        if tr is None and MARK.search(core):
            m = re.match(r"^([^<]+?)( – | : |: )(<\d+>.*)$", core)
            if m:
                # "Authority – <1>Site – page</1>": translate the text and the link label separately
                head = self.table.get(m.group(1).strip())
                tail, mm = m.group(3), re.match(r"^<(\d+)>([^<]+)</\1>$", m.group(3))
                inner = self._lookup(mm.group(2)) if mm else None
                if inner is not None and not MARK.search(inner):
                    tail = f"<{mm.group(1)}>{inner}</{mm.group(1)}>"
                if head is None and inner is not None and parts and parts[0][0] == "t":
                    # untranslated official name: keep it exactly as written (country names included)
                    raw, sep = html.unescape(parts[0][1]).strip(), m.group(2).strip()
                    if raw.endswith(sep):
                        raw = raw[: -len(sep)].strip()
                    del vals[: len(re.findall(r"\{[CND]\}", m.group(1)))]
                    head = raw.replace("{", "(").replace("}", ")")
                if head is not None or inner is not None:
                    tr = (head if head is not None else m.group(1).strip()) + m.group(2) + tail
        if tr is None:
            if self.collect is not None and MARK.search(core):
                self.collect.add(core)
            return "".join(p[1] if p[0] == "t" else p[2] for p in parts)
        if sorted(MARK.findall(tr)) != sorted(MARK.findall(core)):
            return "".join(p[1] if p[0] == "t" else p[2] for p in parts)
        filled = self._fill(tr, vals)
        if filled is None:
            return "".join(p[1] if p[0] == "t" else p[2] for p in parts)
        # re-escape text between markers, then put the original tags back
        pieces = MARK.split(filled)
        out, i = [], 0
        while i < len(pieces):
            if i % 4 == 0:
                out.append(html.escape(pieces[i], quote=False))
                i += 1
            else:
                key = f"<{pieces[i]}{pieces[i + 1]}{pieces[i + 2]}>"
                out.append(tags.get(key, ""))
                i += 3
        lead = full[: len(full) - len(full.lstrip())]
        trail = full[len(full.rstrip()):]
        return html.escape(lead, quote=False) + "".join(out) + html.escape(trail, quote=False)

    def tr_html(self, src):
        toks = TAG.split(src)
        out, unit, n, stack, has_text = [], [], 0, [], False
        skip = None
        keep_next = False

        def flush():
            nonlocal unit, n, stack, has_text
            if unit:
                out.append(self._unit(unit))
            unit, n, stack, has_text = [], 0, [], False

        for tok in toks:
            if not tok:
                continue
            if skip:
                if tok.lower().startswith(("</script", "</style")):
                    skip = None
                    out.append(tok)
                elif skip == "ld":
                    out.append(self._ld(tok))
                else:
                    out.append(tok)
                continue
            if tok.startswith("<"):
                m = re.match(r"<(/?)([a-zA-Z0-9]+)", tok)
                name = m.group(2).lower() if m else ""
                closing = bool(m and m.group(1))
                tok = self._attr(tok) if not closing else tok
                if name in ("script", "style") and not closing:
                    flush()
                    out.append(tok)
                    skip = "ld" if "application/ld+json" in tok else name
                    continue
                if name in INLINE and ((closing and stack and stack[-1][0] == name) or (not closing and has_text)):
                    if name == "br":
                        n += 1
                        unit.append(("m", f"<{n}/>", tok))
                    elif closing:
                        _, k = stack.pop()
                        unit.append(("m", f"</{k}>", tok))
                    else:
                        n += 1
                        stack.append((name, n))
                        unit.append(("m", f"<{n}>", tok))
                    continue
                flush()
                out.append(tok)
                keep_next = 'translate="no"' in tok
            elif keep_next:
                out.append(tok)
                keep_next = False
            else:
                unit.append(("t", tok))
                if tok.strip():
                    has_text = True
        flush()
        return "".join(out)

    def _ld(self, txt):
        try:
            data = json.loads(txt)
        except Exception:
            return txt

        def walk(o):
            if isinstance(o, dict):
                return {k: (self.tr_plain(v) or v) if k in ("name", "text") and isinstance(v, str) else walk(v) for k, v in o.items()}
            if isinstance(o, list):
                return [walk(x) for x in o]
            return o
        return json.dumps(walk(data), ensure_ascii=False)
