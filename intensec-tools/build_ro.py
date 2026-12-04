"""Build the standalone Romanian INTENSEC site (intensec-site-ro/, for intensec.ro)
from the English site (intensec-site/, for intensec.eu).

Usage: python3 intensec-tools/build_ro.py
Every English text must have an entry in ro_dict.RO; the build stops and lists any that are missing.
The output folder is recreated on each run: edit the English site or the dictionary, not the output.
"""
import glob, html, os, posixpath, re, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from seg import walk
from ro_dict import RO
from legal import main_html

ROOT = os.path.dirname(HERE)
EN_SITE = os.path.join(ROOT, "intensec-site")
RO_SITE = os.path.join(ROOT, "intensec-site-ro")
EN_BASE, RO_BASE = "https://intensec.eu/", "https://intensec.ro/"

# Romanian page addresses (English folder -> Romanian folder). Each maps one folder level to one,
# so asset paths keep the same depth.
SLUGS = {
    "": "",
    "about/": "despre/",
    "about/international-footprint/": "despre/prezenta-internationala/",
    "about/leadership/": "despre/conducere/",
    "clients/": "clienti/",
    "clients/testimonials/": "clienti/testimoniale/",
    "contact/": "contact/",
    "services/": "servicii/",
    "services/classified-projects/": "servicii/proiecte-clasificate/",
    "services/classified-projects/facility-security-clearance/": "servicii/proiecte-clasificate/certificat-securitate-industriala/",
    "services/cleared-it-teams/": "servicii/echipe-it-autorizate/",
    "services/red-teaming/": "servicii/red-teaming/",
    "services/red-teaming/vapt/": "servicii/red-teaming/vapt/",
    "services/strategic-consultancy/": "servicii/consultanta-strategica/",
    "privacy/": "confidentialitate/",
    "terms/": "termeni-si-conditii/",
}
# Legal pages: the Romanian main content is written in legal.py (different operator, law and authority)
LEGAL = {"privacy/index.html": "privacy", "terms/index.html": "terms"}
SKIP_URL = re.compile(r"^(?:[a-z]+:|#|/)", re.I)

def ro_rel(en_rel):  # "about/index.html" -> "despre/index.html"
    return SLUGS[en_rel[: -len("index.html")]] + "index.html"

def relink(out, en_rel):
    """Point every relative link to a page at its Romanian address."""
    en_dir, ro_dir = posixpath.dirname(en_rel), posixpath.dirname(ro_rel(en_rel))
    def fix(m):
        url = m.group(2)
        if SKIP_URL.match(url):
            return m.group(0)
        path, frag = (url.split("#", 1) + [""])[:2]
        target = posixpath.normpath(posixpath.join(en_dir, path))
        if not target.endswith("index.html"):
            return m.group(0)  # an asset: same place, same depth
        target = "" if target == "index.html" else target
        new = posixpath.relpath(ro_rel(target or "index.html"), ro_dir or ".")
        return f'{m.group(1)}="{new}{"#" + frag if frag else ""}"'
    return re.sub(r'\b(href)="([^"]*)"', fix, out)

def esc_text(s): return html.escape(s, quote=False)
def esc_attr(s): return html.escape(s, quote=True)

pages = sorted(os.path.relpath(f, EN_SITE) for f in glob.glob(EN_SITE + "/**/index.html", recursive=True))
missing = set()
outputs = {}
for rel in pages:
    src = open(os.path.join(EN_SITE, rel), encoding="utf-8").read()
    if rel in LEGAL:
        src = re.sub(r"<main[\s\S]*?</main>", "<!--RO-MAIN-->", src, count=1)
    def tr(v, raw, attr=False):
        if v not in RO:
            missing.add(v)
            return raw
        return esc_attr(RO[v]) if attr else esc_text(RO[v])
    out = walk(src, lambda v, r: tr(v, r), lambda v, r: tr(v, r, True))
    out = out.replace('<html lang="en">', '<html lang="ro">', 1)
    p_en, p_ro = rel[: -len("index.html")], SLUGS[rel[: -len("index.html")]]
    out = out.replace(f'"{EN_BASE}{p_en}"', f'"{RO_BASE}{p_ro}"')  # canonical, og:url
    out = out.replace(EN_BASE, RO_BASE)  # og:image, twitter:image
    out = relink(out, rel)
    if rel in LEGAL:
        out = out.replace("<!--RO-MAIN-->", main_html(LEGAL[rel], "ro"), 1)
    if "og:locale" not in out:
        out = re.sub(r'(<meta property="og:type"[^>]*/>)',
                     r'\1\n    <meta property="og:locale" content="ro_RO" />', out, count=1)
    outputs[rel] = out

if missing:
    print("MISSING TRANSLATIONS (add them to ro_dict.py):")
    for m in sorted(missing):
        print(" -", m)
    sys.exit(1)

if os.path.isdir(RO_SITE):
    shutil.rmtree(RO_SITE)
shutil.copytree(os.path.join(EN_SITE, "assets"), os.path.join(RO_SITE, "assets"))
for rel, out in outputs.items():
    dest = os.path.join(RO_SITE, ro_rel(rel))
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, "w", encoding="utf-8").write(out)

# Romanian labels for the mobile menu button
js = os.path.join(RO_SITE, "assets", "navigation.js")
s = open(js, encoding="utf-8").read()
s = s.replace('open ? "Close" : "Menu"', 'open ? "Închide" : "Meniu"')
open(js, "w", encoding="utf-8").write(s)

open(os.path.join(RO_SITE, "robots.txt"), "w").write(f"User-agent: *\nAllow: /\n\nSitemap: {RO_BASE}sitemap.xml\n")
sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
sm += [f"  <url><loc>{RO_BASE}{SLUGS[rel[:-len('index.html')]]}</loc></url>" for rel in pages]
sm.append("</urlset>\n")
open(os.path.join(RO_SITE, "sitemap.xml"), "w").write("\n".join(sm))
print(f"Built {len(pages)} Romanian pages in {RO_SITE}")
