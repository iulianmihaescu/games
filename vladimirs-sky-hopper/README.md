# 🛩️ Vladimir's Sky Hopper

Un joc de zbor pentru copii, în stilul jocurilor de platformă: Vladimir, pilot cu cască de aviator,
zboară cu avionul lui galben din capitală în capitală și încearcă să le viziteze pe **toate cele 197 de capitale ale lumii**.
Textele și vocea sunt în engleză.

## Cum se joacă

Deschide `index.html` în browser (merge și fără server).

- **Pe hartă** alegi următoarea capitală: din listă (sortată după distanță, filtrată pe continente, „doar nevizitate”),
  scriind numele capitalei sau al țării, cu 🎲 Surprise, sau atingând punctul de pe hartă (a doua atingere pornește zborul).
- **Zborul** e un mini-joc: avionul urcă și coboară cu ↑ ↓ (sau W / S, ori atingând și glisând degetul pe tabletă).
  - 🪙 monede de prins, 🧱 blocuri cu stea (+5 monede), ⭐ steaua magică (6 secunde de invincibilitate);
  - 🐦 păsări și ⛈️ nori de furtună de ocolit — dacă îi atingi pierzi câteva monede, nimic mai rău.
  - Durata zborului crește cu distanța (20–60 de secunde); peisajul se schimbă după continentul destinației
    (dealuri, munți, dune, ocean). Butonul „Land now” aterizează imediat.
- **La aterizare**: orașul cu panoul „Welcome to …”, apoi cardul cu steagul, capitala și țara, citite cu voce tare, plus ștampila nouă.
- **Pașaportul** 📒 arată capitalele vizitate pe fiecare continent, monedele, kilometrii și ștampilele.
- Progresul se păstrează în browser. Călătoria începe la Lisabona (cea mai apropiată capitală de Madeira).

## Date

- `data/capitals.js`: 197 de capitale — cele 193 de state ONU, plus Vatican, Palestina, Kosovo și Taiwan.
- Harta: [Natural Earth](https://www.naturalearthdata.com/) 1:110m prin [world-atlas](https://github.com/topojson/world-atlas);
  [d3](https://d3js.org/) și [topojson-client](https://github.com/topojson/topojson-client) (ISC), în `vendor/`.
- Steagurile vin de pe flagcdn.com; fără internet se folosesc emoji-uri.
- Personajul, avionul, muzica și sunetele sunt originale, desenate și generate în cod.
