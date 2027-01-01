# 🚌 Quiz Bus

Joc de cultură generală în limba engleză pentru copii de aproximativ 10 ani, cu materii studiate la școlile primare britanice (Key Stage 1 și 2, vârsta 6–10 ani).

- 1000 de întrebări, 10 materii × 100: Maths, English, Science, History, Geography, Computing, Art & Design, Music, Portuguese (europeană), World Religions.
- Plus „Mystery Tour”: câte o întrebare din fiecare materie.
- Fiecare întrebare are 4 variante și un singur răspuns corect, urmat de o scurtă explicație.
- O rundă are 10 întrebări, de la ușor la greu (3 ușoare, 4 medii, 3 grele). Întrebările deja văzute revin abia după ce s-au epuizat celelalte de același nivel. Fiecare răspuns corect aduce un pasager în autobuz.
- Un ajutor pe rundă elimină două variante greșite. Nu există limită de timp.
- Cele mai bune scoruri se păstrează în browser.

## Cum se joacă

Deschide `index.html` în browser. Merge și de la tastatură (1–4 sau A–D, apoi Enter).

## Cum adaugi întrebări

Fiecare materie are fișierul ei în `questions/`, cu trei liste: ușor, mediu, greu (primele 20 de întrebări ale majorității materiilor sunt în `questions.js`). Fiecare întrebare are forma `[întrebare, răspuns corect, greșit, greșit, greșit, explicație]`. Jocul amestecă singur variantele.
