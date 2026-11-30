# 🚢 Turbo's Sea Voyage

Un joc cu vaporașul pentru copii: **Turbo**, o vidră-căpitan căreia îi place să meargă repede, navighează
din port în port spre **porturile principale ale fiecărei țări** (429 de porturi în 169 de țări și teritorii).
Rutele sunt reale, calculate pe apă: oceane, mări, strâmtori, **canale** (Suez, Panama, Kiel, Corint, Dunăre–Marea Neagră,
Main–Dunăre, Volga–Don, Moscova, Volga–Baltica, Welland…) și **fluvii** (Dunăre, Rin, Elba, Sena, Tamisa, Volga, Don,
Mississippi, Sf. Laurențiu, Amazon, Paraná, Paraguay, Yangtze, Mekong, Nil…), plus Marile Lacuri și Marea Caspică.
Textele și vocea sunt în engleză. Personajul, vaporașul, muzica și sunetele sunt originale, desenate și generate în cod.

## Cum se joacă

Deschide `index.html` în browser (merge și fără server).

- **Pe hartă** alegi portul următor: din listă (după distanță, pe continente, „doar porturi noi”, „doar porturi fluviale/la lac”),
  scriind numele portului sau al țării, cu 🎲 Surprise, sau atingând punctul de pe hartă (a doua atingere pornește călătoria).
  Panoul arată ruta și toate apele prin care va trece vaporul.
- **Călătoria** e un mini-joc pe harta adevărată, rotită ca vaporul să meargă mereu „în sus”:
  - cârma: ← → (sau A / D), ori atingi și tragi cu degetul; **TURBO**: ține apăsat Space (sau butonul 🚀);
  - 🪙 monede, 🐟 pești (umplu bara de turbo), ⭐ steaua (magnet + invincibilitate);
  - de ocolit: stânci, vârtejuri, aisberguri (în apele reci) și bușteni (pe fluvii) — te costă câteva monede, nimic mai rău;
  - la fiecare apă nouă apare un banner („Entering the Suez Canal!”) citit cu voce tare.
- **La sosire**: steagul, portul, țara și lista apelor traversate; porturile noi primesc ștampilă.
- **Jurnalul de bord** 📒 arată porturile, țările, apele explorate (mări, oceane, canale, fluvii, lacuri, strâmtori) și ștampilele.
- Progresul se păstrează în browser. Călătoria începe la Funchal (Madeira).

Țările fără ieșire la mare apar doar dacă au un port legat de mare pe un fluviu (Austria, Ungaria, Slovacia, Serbia,
Elveția, Luxemburg, Cehia, Moldova, Paraguay, Bolivia) sau la Marea Caspică (Kazahstan, Turkmenistan, Azerbaidjan).

## Date și instrumente

- `data/ports.js`: porturile (editabil de mână).
- `data/water.js`: grila de navigație de 0,25° (uscat / mare / căi navigabile), generată de `tools/build-water.js`
  din harta Natural Earth 1:50m, râurile 1:10m și lacurile 1:50m ([Natural Earth](https://www.naturalearthdata.com/), domeniu public)
  plus canalele, strâmtorile și gurile de fluviu trasate în script.
- `router.js`: căutarea rutei (A*) pe grilă și numele mărilor; merge și în Node.
- `tools/check-routes.js` verifică faptul că fiecare port e accesibil pe apă (`node tools/check-routes.js`,
  sau `node tools/check-routes.js Funchal Vienna` pentru o rută anume); `tools/peek.js lon lat` desenează grila în jurul unui punct.
- Harta: Natural Earth prin [world-atlas](https://github.com/topojson/world-atlas); [d3](https://d3js.org/) și
  [topojson-client](https://github.com/topojson/topojson-client) (ISC), în `vendor/`. Steagurile vin de pe flagcdn.com; fără internet se folosesc emoji-uri.
