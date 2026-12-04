"""Build the Romanian version of the INTENSEC site (intensec-site/ro/) from the English pages.

Usage: python3 build_ro.py
Every English text must have an entry in ro_dict.RO; the build stops and lists any that are missing.
"""
import glob, html, os, posixpath, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from seg import walk
from ro_dict import RO

SITE = os.path.join(os.path.dirname(HERE), "intensec-site")
BASE = "https://intensec.eu/"
SKIP_URL = re.compile(r"^(?:[a-z]+:|#|/)", re.I)

def esc_text(s): return html.escape(s, quote=False)
def esc_attr(s): return html.escape(s, quote=True)

def url_path(rel):  # "about/index.html" -> "about/"
    return rel[: -len("index.html")]

def lang_link(href, code, label, name):
    return (f'<a class="nav-lang" href="{href}" hreflang="{code}" lang="{code}" '
            f'aria-label="{name}">{label}</a>')

def alternates(rel):
    p = url_path(rel)
    return (f'\n    <link rel="alternate" hreflang="en" href="{BASE}{p}" />'
            f'\n    <link rel="alternate" hreflang="ro" href="{BASE}ro/{p}" />'
            f'\n    <link rel="alternate" hreflang="x-default" href="{BASE}{p}" />')

pages = sorted(os.path.relpath(f, SITE) for f in glob.glob(SITE + "/**/index.html", recursive=True)
               if not os.path.relpath(f, SITE).startswith("ro/"))
missing = set()

for rel in pages:
    depth = rel.count("/")
    en_path = os.path.join(SITE, rel)
    src = open(en_path, encoding="utf-8").read()

    # --- English page: add hreflang alternates and the RO switch (once) ---
    if 'hreflang="ro"' not in src:
        src = re.sub(r'(<link rel="canonical"[^>]*/>)', lambda m: m.group(1) + alternates(rel), src, count=1)
        to_ro = "../" * depth + "ro/" + rel
        src = re.sub(r'(<a class="nav-contact"[^>]*>[^<]*</a>)',
                     lambda m: m.group(1) + "\n          " + lang_link(to_ro, "ro", "RO", "Versiunea în limba română"),
                     src, count=1)
        open(en_path, "w", encoding="utf-8").write(src)

    # --- Romanian page ---
    def tr(v, raw, attr=False):
        if v not in RO:
            missing.add(v)
            return raw
        return esc_attr(RO[v]) if attr else esc_text(RO[v])
    out = walk(src, lambda v, r: tr(v, r), lambda v, r: tr(v, r, True))

    # language, canonical, og:url, og:locale
    out = out.replace('<html lang="en">', '<html lang="ro">', 1)
    out = re.sub(r'(<link rel="canonical" href=")' + re.escape(BASE), r"\g<1>" + BASE + "ro/", out, count=1)
    out = re.sub(r'(<meta\s+property="og:url"\s+content=")' + re.escape(BASE), r"\g<1>" + BASE + "ro/", out, count=1)
    if "og:locale" not in out:
        out = re.sub(r'(<meta property="og:type"[^>]*/>)',
                     r'\1\n    <meta property="og:locale" content="ro_RO" />', out, count=1)

    # relative URLs: assets go one level further up; pages stay inside ro/
    page_dir = posixpath.dirname(rel)
    def fix(m):
        attr, url = m.group(1), m.group(2)
        if SKIP_URL.match(url):
            return m.group(0)
        target = posixpath.normpath(posixpath.join(page_dir, url))
        if target.startswith("assets/") or target in ("robots.txt", "sitemap.xml"):
            url = "../" + url
        return f'{attr}="{url}"'
    out = re.sub(r'\b(href|src)="([^"]*)"', fix, out)

    # swap the language switch: RO page links back to the English page
    to_en = "../" * (depth + 1) + rel
    out = re.sub(r'<a class="nav-lang"[^>]*>RO</a>',
                 lang_link(to_en, "en", "EN", "English version"), out, count=1)

    dest = os.path.join(SITE, "ro", rel)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, "w", encoding="utf-8").write(out)

if missing:
    print("MISSING TRANSLATIONS:")
    for m in sorted(missing):
        print(" -", m)
    sys.exit(1)

# sitemap with both languages
urls = [url_path(r) for r in pages]
sm = ['<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
for p in urls:
    for loc in (BASE + p, BASE + "ro/" + p):
        sm.append(f"  <url><loc>{loc}</loc>"
                  f'<xhtml:link rel="alternate" hreflang="en" href="{BASE}{p}"/>'
                  f'<xhtml:link rel="alternate" hreflang="ro" href="{BASE}ro/{p}"/></url>')
sm.append("</urlset>\n")
open(os.path.join(SITE, "sitemap.xml"), "w", encoding="utf-8").write("\n".join(sm))
print(f"Built {len(pages)} Romanian pages.")
