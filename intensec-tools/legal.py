"""Privacy policy and terms and conditions for intensec.eu (English) and intensec.ro (Romanian).

The texts describe how the sites actually work: static pages, no cookies, no analytics,
no forms, no third-party content; only web server logs and enquiries sent by email or phone.
If the sites change (analytics, a contact form, an embedded map...), update these texts.

Run `python3 intensec-tools/legal.py` to (re)write the English pages intensec-site/privacy/ and
intensec-site/terms/. The Romanian pages are written by build_ro.py, which takes RO_MAIN from here.
"""
import html, os, posixpath, re

UPDATED = {"en": "4 December 2026", "ro": "4 decembrie 2026"}

# Each section: (title, [blocks]); a block is a paragraph string or a list of bullet strings.
# Paragraph strings may contain the markup {terms}, {privacy} and {contact} for links.
PRIVACY = {
    "en": {
        "title": "Privacy policy",
        "intro": "This policy explains what personal data is processed when you visit intensec.eu or contact us, "
                 "and the rights you have. In short: this website uses no cookies, no analytics and no tracking, "
                 "and it has no forms.",
        "sections": [
            ("Who we are", [
                "intensec.eu is operated by INTENSEC RO SRL (tax ID RO36918540) and INTENSEC RESEARCH DEVELOPMENT "
                "SRL (tax ID RO39776512). In this policy, “INTENSEC”, “we” and “us” mean these two companies, as "
                "controllers of the personal data described below.",
                ["Brussels office: 2–4 Rond-point Schuman, Level 6, 1040 Brussels, Belgium",
                 "Email: office@intensec.eu",
                 "Phone: +32 2 886 02 55"],
                "For any question about this policy or your personal data, write to office@intensec.eu.",
            ]),
            ("What this website does not do", [
                ["It does not set cookies and does not store anything in your browser.",
                 "It does not use analytics, advertising or social media tracking tools.",
                 "It does not load content from other websites: fonts, images and scripts are served from our own server.",
                 "It has no contact form, account or newsletter sign-up."],
                "Because no cookies or similar technologies are used, the website does not ask for cookie consent.",
            ]),
            ("Server logs", [
                "Like any website, intensec.eu is delivered by a web server that automatically records technical "
                "information about each request in log files:",
                ["the IP address of the device making the request;",
                 "the date and time of the request;",
                 "the page or file requested and the response status;",
                 "the referring page, if your browser sends it;",
                 "the browser and operating system (user agent)."],
                "We use this information only to deliver the website, keep it secure and investigate technical "
                "problems or attacks. The legal basis is our legitimate interest in operating a secure website "
                "(Article 6(1)(f) GDPR). We do not use the logs to build profiles of visitors or combine them with "
                "other data. Logs are kept only as long as needed for these purposes, under our hosting server’s "
                "log rotation, and then deleted. If a log entry is needed to investigate a specific security "
                "incident, we keep it until that investigation is closed.",
            ]),
            ("When you contact us", [
                "The website shows our email addresses and phone numbers. If you write to us or call, we process "
                "the information you choose to give us, such as your name, organisation, job title, contact details "
                "and the content of your message.",
                "We use it to answer your enquiry, to prepare and discuss a possible engagement and to manage our "
                "business relationship. The legal basis is taking steps at your request before entering into a "
                "contract (Article 6(1)(b) GDPR) and our legitimate interest in responding to business enquiries "
                "(Article 6(1)(f) GDPR).",
                "We keep correspondence for as long as needed to handle your enquiry and any resulting business "
                "relationship, and afterwards only as long as required by law, for example for accounting or tax "
                "purposes, or to establish or defend legal claims.",
                "Please do not send classified information or special categories of personal data (such as health "
                "data) by email. Ordinary email is not encrypted end to end. As stated on our contact page, send "
                "only unclassified details in a first enquiry.",
            ]),
            ("Links to other websites", [
                "Some pages link to LinkedIn profiles and to Google Maps. These are ordinary links: nothing is "
                "loaded from those services until you click. Once you follow a link, the other website’s own "
                "privacy and cookie policies apply.",
            ]),
            ("Who receives your data", [
                "We do not sell personal data and do not share it for marketing purposes. Personal data may be "
                "processed on our behalf by:",
                ["our website hosting provider, which stores the website and the server logs;",
                 "our email service provider, which stores our correspondence."],
                "These providers act as processors under our instructions. We may also disclose data to "
                "professional advisers or to public authorities where the law requires it.",
                "We do not intend to transfer personal data outside the European Economic Area. If a service "
                "provider processes data outside the EEA, we make sure the transfer is covered by an adequacy "
                "decision or by appropriate safeguards such as the European Commission’s standard contractual "
                "clauses.",
            ]),
            ("Your rights", [
                "Under the General Data Protection Regulation you have the right to:",
                ["access the personal data we hold about you;",
                 "have inaccurate data corrected;",
                 "have your data erased;",
                 "restrict the processing of your data;",
                 "object to processing based on our legitimate interests;",
                 "receive data you gave us in a portable format, where applicable."],
                "To exercise these rights, write to office@intensec.eu. We will reply within one month. We may ask "
                "you to confirm your identity before acting on a request.",
                "You also have the right to lodge a complaint with a data protection authority. In Belgium this is "
                "the Data Protection Authority (Autorité de protection des données / Gegevensbeschermingsautoriteit), "
                "www.dataprotectionauthority.be. You may also contact the authority in the EU country where you "
                "live or work.",
            ]),
            ("Changes to this policy", [
                "If the way the website works changes, for example if we add analytics or a contact form, we will "
                "update this policy before the change takes effect. The date at the top shows when it was last "
                "updated. See also our {terms}.",
            ]),
        ],
    },
    "ro": {
        "title": "Politica de confidențialitate",
        "intro": "Această politică explică ce date cu caracter personal sunt prelucrate atunci când vizitați intensec.ro "
                 "sau ne contactați și ce drepturi aveți. Pe scurt: acest site nu folosește cookie-uri, instrumente "
                 "de analiză sau de urmărire și nu conține formulare.",
        "sections": [
            ("Cine suntem", [
                "Site-ul intensec.ro este operat de INTENSEC RO SRL (CIF RO36918540) și INTENSEC RESEARCH DEVELOPMENT "
                "SRL (CIF RO39776512). În această politică, „INTENSEC”, „noi” și „ne” înseamnă aceste două societăți, "
                "în calitate de operatori ai datelor cu caracter personal descrise mai jos.",
                ["Biroul din București: Drumul Nisipoasa nr. 46–52, Sector 1, 013997 București, România",
                 "E-mail: office@intensec.ro",
                 "Telefon: +40 371 121 121"],
                "Pentru orice întrebare despre această politică sau despre datele dumneavoastră, scrieți-ne la "
                "office@intensec.ro.",
            ]),
            ("Ce nu face acest site", [
                ["Nu plasează cookie-uri și nu stochează nimic în browserul dumneavoastră.",
                 "Nu folosește instrumente de analiză a traficului, de publicitate sau de urmărire prin rețele sociale.",
                 "Nu încarcă conținut de pe alte site-uri: fonturile, imaginile și scripturile sunt găzduite pe serverul nostru.",
                 "Nu are formular de contact, conturi de utilizator sau abonare la newsletter."],
                "Deoarece nu folosim cookie-uri sau tehnologii similare, site-ul nu solicită consimțământ pentru cookie-uri.",
            ]),
            ("Jurnalele serverului", [
                "Ca orice site, intensec.ro este livrat de un server web care înregistrează automat, în fișiere "
                "jurnal, informații tehnice despre fiecare accesare:",
                ["adresa IP a dispozitivului care face cererea;",
                 "data și ora cererii;",
                 "pagina sau fișierul solicitat și codul de răspuns;",
                 "pagina de pe care ați ajuns, dacă browserul o transmite;",
                 "browserul și sistemul de operare (user agent)."],
                "Folosim aceste informații doar pentru a livra site-ul, pentru a-l menține în siguranță și pentru a "
                "investiga probleme tehnice sau atacuri. Temeiul legal este interesul nostru legitim de a opera un "
                "site sigur (art. 6 alin. (1) lit. f) din GDPR). Nu folosim jurnalele pentru a crea profiluri ale "
                "vizitatorilor și nu le combinăm cu alte date. Jurnalele sunt păstrate doar cât este necesar în "
                "aceste scopuri, conform rotației jurnalelor pe serverul de găzduire, apoi sunt șterse. Dacă o "
                "înregistrare este necesară pentru investigarea unui incident de securitate, o păstrăm până la "
                "încheierea investigației.",
            ]),
            ("Când ne contactați", [
                "Site-ul afișează adresele noastre de e-mail și numerele de telefon. Dacă ne scrieți sau ne sunați, "
                "prelucrăm informațiile pe care alegeți să ni le transmiteți, cum ar fi numele, organizația, funcția, "
                "datele de contact și conținutul mesajului.",
                "Le folosim pentru a răspunde solicitării, pentru a pregăti și discuta o eventuală colaborare și "
                "pentru a gestiona relația de afaceri. Temeiul legal este efectuarea de demersuri, la cererea "
                "dumneavoastră, înainte de încheierea unui contract (art. 6 alin. (1) lit. b) din GDPR) și interesul "
                "nostru legitim de a răspunde solicitărilor comerciale (art. 6 alin. (1) lit. f) din GDPR).",
                "Păstrăm corespondența cât este necesar pentru a soluționa solicitarea și eventuala relație de afaceri "
                "care rezultă din ea, iar ulterior doar cât impune legea, de exemplu în scopuri contabile sau fiscale, "
                "ori pentru constatarea sau apărarea unor drepturi în instanță.",
                "Vă rugăm să nu trimiteți prin e-mail informații clasificate sau categorii speciale de date personale "
                "(de exemplu, date privind sănătatea). E-mailul obișnuit nu este criptat end-to-end. Așa cum precizăm "
                "pe pagina de contact, la prima solicitare trimiteți doar informații neclasificate.",
            ]),
            ("Linkuri către alte site-uri", [
                "Unele pagini conțin linkuri către profiluri LinkedIn și către Google Maps. Sunt linkuri obișnuite: "
                "nu se încarcă nimic de la aceste servicii până nu dați click. După ce accesați un astfel de link, "
                "se aplică politicile de confidențialitate și de cookie-uri ale site-ului respectiv.",
            ]),
            ("Cine primește datele", [
                "Nu vindem date cu caracter personal și nu le transmitem în scopuri de marketing. Datele pot fi "
                "prelucrate în numele nostru de:",
                ["furnizorul de găzduire a site-ului, care stochează site-ul și jurnalele serverului;",
                 "furnizorul serviciului de e-mail, care stochează corespondența noastră."],
                "Acești furnizori acționează ca persoane împuternicite, pe baza instrucțiunilor noastre. Putem "
                "dezvălui date și consultanților noștri profesionali sau autorităților publice, atunci când legea o cere.",
                "Nu intenționăm să transferăm date cu caracter personal în afara Spațiului Economic European. Dacă un "
                "furnizor prelucrează date în afara SEE, ne asigurăm că transferul se bazează pe o decizie privind "
                "caracterul adecvat sau pe garanții adecvate, cum ar fi clauzele contractuale standard ale Comisiei Europene.",
            ]),
            ("Drepturile dumneavoastră", [
                "Potrivit Regulamentului general privind protecția datelor (GDPR), aveți dreptul:",
                ["de acces la datele pe care le deținem despre dumneavoastră;",
                 "la rectificarea datelor inexacte;",
                 "la ștergerea datelor;",
                 "la restricționarea prelucrării;",
                 "de a vă opune prelucrării bazate pe interesul nostru legitim;",
                 "la portabilitatea datelor pe care ni le-ați furnizat, acolo unde este cazul."],
                "Pentru a vă exercita aceste drepturi, scrieți-ne la office@intensec.ro. Vă răspundem în termen de "
                "o lună. Este posibil să vă cerem să vă confirmați identitatea înainte de a da curs unei solicitări.",
                "Aveți, de asemenea, dreptul de a depune o plângere la Autoritatea Națională de Supraveghere a "
                "Prelucrării Datelor cu Caracter Personal (ANSPDCP), B-dul G-ral. Gheorghe Magheru nr. 28-30, "
                "Sector 1, București, www.dataprotection.ro, sau la autoritatea din statul UE în care locuiți ori lucrați.",
            ]),
            ("Modificări ale politicii", [
                "Dacă modul de funcționare a site-ului se schimbă, de exemplu dacă adăugăm un instrument de analiză "
                "sau un formular de contact, vom actualiza această politică înainte ca modificarea să intre în vigoare. "
                "Data de la începutul paginii arată când a fost actualizată ultima dată. Consultați și {terms}.",
            ]),
        ],
    },
}

TERMS = {
    "en": {
        "title": "Terms and conditions",
        "intro": "These terms apply to your use of intensec.eu. By using the website, you accept them. "
                 "If you do not agree with them, please do not use the website.",
        "sections": [
            ("About the website", [
                "intensec.eu is operated by INTENSEC RO SRL (tax ID RO36918540) and INTENSEC RESEARCH DEVELOPMENT SRL "
                "(tax ID RO39776512), together “INTENSEC”. Contact: 2–4 Rond-point Schuman, Level 6, 1040 Brussels, "
                "Belgium, office@intensec.eu. The website presents our company and our services in defence, "
                "security and cybersecurity.",
            ]),
            ("Information only", [
                "The content of this website is general information about INTENSEC and its services. It is not "
                "legal, security or other professional advice, and it is not an offer capable of acceptance. We "
                "provide services only under a separate written agreement, whose terms prevail over anything on "
                "this website.",
                "We take care to keep the information accurate and up to date, but we do not guarantee that it is "
                "complete, accurate or current at all times. We may change the website or its content at any time "
                "without notice.",
            ]),
            ("Intellectual property", [
                "The texts, design, graphics, photographs and the INTENSEC name and logo are owned by INTENSEC or "
                "used with the permission of their owners. You may view, download and print pages for your personal "
                "use or for internal use within your organisation. Any other reproduction, distribution or "
                "modification requires our prior written consent.",
                "The names and logos of client organisations are trademarks of their respective owners. They are "
                "shown to identify organisations we have worked with, and their presence does not mean those "
                "organisations endorse this website. The IBM Plex Sans typeface is used under the SIL Open Font License.",
            ]),
            ("Testimonials", [
                "Testimonials reflect the experience of the persons named and refer to specific projects. Results "
                "depend on each project’s circumstances and are not a guarantee of similar outcomes.",
            ]),
            ("Acceptable use", [
                "You must not use the website in a way that breaks the law or harms INTENSEC or others. In particular, "
                "you must not:",
                ["attempt to gain unauthorised access to the website, the server or related systems;",
                 "interfere with the operation of the website, for example by overloading it;",
                 "collect contact details from the website to send unsolicited messages."],
                "Security testing of this website or its infrastructure, including vulnerability scanning and "
                "penetration testing, is not permitted without our prior written authorisation.",
            ]),
            ("Links to other websites", [
                "The website links to third-party websites such as LinkedIn and Google Maps. We do not control "
                "those websites and are not responsible for their content or for how they process your data.",
            ]),
            ("Availability and liability", [
                "We aim to keep the website available but do not guarantee that it will be uninterrupted or free of "
                "errors. To the extent permitted by law, INTENSEC is not liable for any damage arising from the use "
                "of the website, from its unavailability or from reliance on its content. Nothing in these terms "
                "limits liability that cannot be limited under applicable law, such as liability for intentional "
                "misconduct or gross negligence.",
            ]),
            ("Personal data", [
                "How we process personal data is explained in our {privacy}.",
            ]),
            ("Applicable law", [
                "These terms are governed by Belgian law. Any dispute relating to the website falls within the "
                "jurisdiction of the courts of Brussels, without prejudice to mandatory rules that protect consumers "
                "in their country of residence.",
            ]),
            ("Changes and contact", [
                "We may update these terms. The version published on this page, with the date shown at the top, "
                "applies. For any question, write to office@intensec.eu or see our {contact}.",
            ]),
        ],
    },
    "ro": {
        "title": "Termeni și condiții",
        "intro": "Acești termeni se aplică utilizării site-ului intensec.ro. Prin folosirea site-ului, îi acceptați. "
                 "Dacă nu sunteți de acord cu ei, vă rugăm să nu folosiți site-ul.",
        "sections": [
            ("Despre site", [
                "Site-ul intensec.ro este operat de INTENSEC RO SRL (CIF RO36918540) și INTENSEC RESEARCH DEVELOPMENT "
                "SRL (CIF RO39776512), denumite împreună „INTENSEC”. Contact: Drumul Nisipoasa nr. 46–52, Sector 1, "
                "013997 București, România, office@intensec.ro. Site-ul prezintă compania noastră și serviciile "
                "noastre în domeniile apărării, securității și securității cibernetice.",
            ]),
            ("Caracter informativ", [
                "Conținutul acestui site reprezintă informații generale despre INTENSEC și serviciile sale. Nu "
                "constituie consultanță juridică, de securitate sau de altă natură profesională și nu reprezintă o "
                "ofertă fermă. Prestăm servicii numai pe baza unui contract scris separat, ale cărui prevederi au "
                "prioritate față de orice informație de pe acest site.",
                "Ne străduim ca informațiile să fie corecte și actualizate, dar nu garantăm că sunt în orice moment "
                "complete, exacte sau la zi. Putem modifica site-ul sau conținutul acestuia oricând, fără notificare prealabilă.",
            ]),
            ("Proprietate intelectuală", [
                "Textele, designul, elementele grafice, fotografiile, precum și denumirea și logo-ul INTENSEC aparțin "
                "INTENSEC sau sunt folosite cu acordul titularilor lor. Puteți vizualiza, descărca și tipări pagini "
                "pentru uz personal sau pentru uz intern în cadrul organizației dumneavoastră. Orice altă reproducere, "
                "distribuire sau modificare necesită acordul nostru prealabil, în scris.",
                "Denumirile și logo-urile organizațiilor client sunt mărci ale titularilor lor. Sunt afișate pentru a "
                "identifica organizațiile cu care am lucrat, iar prezența lor nu înseamnă că aceste organizații "
                "susțin acest site. Fontul IBM Plex Sans este folosit în baza licenței SIL Open Font License.",
            ]),
            ("Testimoniale", [
                "Testimonialele reflectă experiența persoanelor menționate și se referă la proiecte concrete. "
                "Rezultatele depind de circumstanțele fiecărui proiect și nu garantează rezultate similare.",
            ]),
            ("Utilizare acceptabilă", [
                "Nu aveți voie să folosiți site-ul într-un mod care încalcă legea sau care aduce prejudicii INTENSEC "
                "ori altor persoane. În special, nu aveți voie:",
                ["să încercați să obțineți acces neautorizat la site, la server sau la sistemele asociate;",
                 "să perturbați funcționarea site-ului, de exemplu prin supraîncărcarea lui;",
                 "să colectați date de contact de pe site pentru a trimite mesaje nesolicitate."],
                "Testarea de securitate a acestui site sau a infrastructurii sale, inclusiv scanarea de "
                "vulnerabilități și testele de penetrare, nu este permisă fără autorizarea noastră prealabilă, în scris.",
            ]),
            ("Linkuri către alte site-uri", [
                "Site-ul conține linkuri către site-uri terțe, precum LinkedIn și Google Maps. Nu controlăm aceste "
                "site-uri și nu răspundem pentru conținutul lor sau pentru modul în care vă prelucrează datele.",
            ]),
            ("Disponibilitate și răspundere", [
                "Ne străduim să menținem site-ul disponibil, dar nu garantăm că funcționarea lui va fi neîntreruptă "
                "sau lipsită de erori. În limita permisă de lege, INTENSEC nu răspunde pentru prejudiciile rezultate "
                "din utilizarea site-ului, din indisponibilitatea acestuia sau din încrederea acordată conținutului "
                "său. Nicio prevedere a acestor termeni nu limitează răspunderea care nu poate fi limitată potrivit "
                "legii aplicabile, cum ar fi răspunderea pentru fapte săvârșite cu intenție sau din culpă gravă.",
            ]),
            ("Date cu caracter personal", [
                "Modul în care prelucrăm datele cu caracter personal este explicat în {privacy}.",
            ]),
            ("Legea aplicabilă", [
                "Acești termeni sunt guvernați de legea română. Orice litigiu legat de site este de competența "
                "instanțelor din București, fără a aduce atingere normelor imperative care protejează consumatorii "
                "în țara lor de reședință.",
            ]),
            ("Modificări și contact", [
                "Putem actualiza acești termeni. Se aplică versiunea publicată pe această pagină, cu data afișată la "
                "început. Pentru orice întrebare, scrieți-ne la office@intensec.ro sau consultați pagina de {contact}.",
            ]),
        ],
    },
}

LABELS = {
    "en": {"home": "Home", "updated": "Last updated", "onpage": "On this page", "crumbs": "Breadcrumb",
           "privacy": ("privacy policy", "../privacy/index.html"),
           "terms": ("terms and conditions", "../terms/index.html"),
           "contact": ("contact page", "../contact/index.html")},
    "ro": {"home": "Acasă", "updated": "Ultima actualizare", "onpage": "Pe această pagină", "crumbs": "Navigare",
           "privacy": ("Politica de confidențialitate", "../confidentialitate/index.html"),
           "terms": ("Termenii și condițiile", "../termeni-si-conditii/index.html"),
           "contact": ("contact", "../contact/index.html")},
}
DOCS = {"privacy": PRIVACY, "terms": TERMS}


def _para(text, lab):
    out = html.escape(text, quote=False)
    for key in ("privacy", "terms", "contact"):
        label, href = lab[key]
        out = out.replace("{" + key + "}", f'<a class="text-link" href="{href}">{html.escape(label)}</a>')
    return out


def main_html(kind, lang):
    doc, lab = DOCS[kind][lang], LABELS[lang]
    secs = doc["sections"]
    nav = "\n".join(f'              <li><a href="#section-{i}">{html.escape(t)}</a></li>'
                    for i, (t, _) in enumerate(secs, 1))
    body = []
    for i, (t, blocks) in enumerate(secs, 1):
        parts = [f'          <section class="article-row" id="section-{i}">', f"            <h2>{html.escape(t)}</h2>"]
        for b in blocks:
            if isinstance(b, list):
                parts.append('            <ul class="legal-list">')
                parts += [f"              <li>{html.escape(x, quote=False)}</li>" for x in b]
                parts.append("            </ul>")
            else:
                parts.append(f"            <p>{_para(b, lab)}</p>")
        parts.append("          </section>")
        body.append("\n".join(parts))
    return f"""<main id="main" tabindex="-1">
      <section class="inner-intro">
        <div class="wrap">
          <nav class="breadcrumbs" aria-label="{lab['crumbs']}">
            <ol>
              <li><a class="crumb" href="../index.html">{lab['home']}</a></li>
              <li aria-current="page">{html.escape(doc['title'])}</li>
            </ol>
          </nav>
          <div class="intro-layout">
            <div class="intro-copy">
              <h1>{html.escape(doc['title'])}</h1>
              <p class="intro-text">{html.escape(doc['intro'], quote=False)}</p>
              <p class="legal-updated">{lab['updated']}: {UPDATED[lang]}</p>
            </div>
          </div>
        </div>
      </section>
      <div class="wrap article-layout section">
        <aside>
          <nav class="section-nav" aria-label="{lab['onpage']}">
            <p class="index-label">{lab['onpage']}</p>
            <ul>
{nav}
            </ul>
          </nav>
        </aside>
        <div class="article-body">
{chr(10).join(body)}
        </div>
      </div>
    </main>"""


EN_META = {
    "privacy": ("privacy", "Privacy Policy | INTENSEC",
                "How intensec.eu handles personal data: no cookies, no analytics and no tracking. Server logs and enquiries by email or phone, and your rights under the GDPR."),
    "terms": ("terms", "Terms and Conditions | INTENSEC",
              "The terms that apply to your use of the intensec.eu website, including intellectual property, acceptable use and liability."),
}


def write_en_pages():
    root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "intensec-site")
    tpl = open(os.path.join(root, "about", "index.html"), encoding="utf-8").read()
    # no "current page" markers from the template
    tpl = tpl.replace(' nav-current"', '"').replace(' aria-current="page"', "")
    for kind, (slug, title, desc) in EN_META.items():
        page = re.sub(r"<main[\s\S]*?</main>", lambda m: main_html(kind, "en"), tpl, count=1)
        page = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", page, count=1)
        page = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + title, page, count=1)
        page = re.sub(r'(<meta\s+(?:name="description"|property="og:description")\s+content=")[^"]*',
                      lambda m: m.group(1) + html.escape(desc), page)
        page = page.replace("https://intensec.eu/about/", f"https://intensec.eu/{slug}/")
        # links in the template are relative to about/: re-base them on the new folder
        def rebase(m):
            url = m.group(2)
            if re.match(r"^(?:[a-z]+:|#|/)", url, re.I) or url.startswith("../" + slug + "/"):
                return m.group(0)
            path, _, frag = url.partition("#")
            target = posixpath.normpath(posixpath.join("about", path))
            new = posixpath.relpath(target, slug)
            return f'{m.group(1)}="{new}{"#" + frag if frag else ""}"'
        tpl_main = main_html(kind, "en")
        page = page.replace(tpl_main, "<!--MAIN-->")
        page = re.sub(r'\b(href|src)="([^"]*)"', rebase, page)
        page = page.replace("<!--MAIN-->", tpl_main)
        dest = os.path.join(root, slug, "index.html")
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        open(dest, "w", encoding="utf-8").write(page)
        print("wrote", dest)


if __name__ == "__main__":
    write_en_pages()
