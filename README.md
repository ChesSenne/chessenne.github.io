# ChesSenne

Een persoonlijke schaakschool voor kinderen vanaf 10 jaar, met Storm het paardje.
Puur statisch (HTML, CSS, JavaScript), geen build-stap, werkt offline na het eerste bezoek.

## Lokaal starten

Open een terminal in deze map en start een kleine webserver:

```
python3 -m http.server 8000
```

Surf daarna naar http://localhost:8000. Rechtstreeks dubbelklikken op index.html werkt niet,
omdat de browser dan geen JSON-bestanden mag inlezen.

## Mappen

| Map | Inhoud |
|---|---|
| `index.html` | Startpagina met de schaakkaart |
| `missie.html` | Speelscherm, kiest de missie via `?m=level1/naam` |
| `instellingen.html` | Naam, lettertype, grootte, geluid en voortgang overzetten |
| `js/` | Engine: bord, regels, oefeningen, tegenstander, voortgang, Storm, geluid |
| `content/index.json` | Welke missies er in elke wereld zitten |
| `content/level1..3/` | Eén JSON-bestand per missie |
| `content/storm.json` | Zinnen van Storm (mag je zelf aanvullen) |
| `vendor/chess.js` | Zetregels (BSD-licentie) |
| `assets/stukken/` | Schaakstukken (cburnett-ontwerp, via react-chessboard, MIT-licentie) |
| `bron/` | Foto's van het cursusmateriaal. Staat in .gitignore en gaat dus niet online |

## Zelf een oefening toevoegen

1. Open het missiebestand, bv. `content/level1/demo-toren.json`.
2. Kies het juiste blok: `uitleg`, `samen`, `oefenen`, `mix` of `bonus`.
3. Voeg een item toe aan `items`. Elk `id` moet uniek zijn.
4. Verhoog `VERSIE` in `sw.js` (bv. `chessenne-v2`), zodat tablets de nieuwe versie ophalen.

Een stelling maak je makkelijk op https://lichess.org/editor: zet de stukken, kopieer de FEN.

### Velden die altijd kunnen

| Veld | Betekenis |
|---|---|
| `id` | Uniek, bv. `L1-M03-O05` |
| `type` | `zet`, `velden`, `keuze`, `ruil`, `mat`, `slaalles` of `uitspelen` |
| `titel` | Korte titel |
| `uitleg` | Korte uitleg boven de opdracht (vooral in uitleg en samen doen) |
| `fen` | Beginstelling. Wie aan zet is, is de speler |
| `opdracht` | Wat het kind moet doen |
| `hints` | Lijst met tips, de eerste komt eerst |
| `na` | Zin die verschijnt als het gelukt is |
| `fouttekst` | Eigen zin bij een foute zet (anders kiest de app er een) |
| `pijlen` | Bv. `[["a1","a8","blauw"]]`. Kleuren: blauw, groen, oranje, rood |
| `markeer` | Bv. `{"groen":["e4","d5"]}`. Kleuren: groen, oranje, blauw, rood |
| `stippen` | `true` toont de mogelijke zetten als stippen |
| `bron` | Waar de oefening vandaan komt, bv. `level1/foto_012.jpg, diagram 3` |
| `twijfel` | `true` als het diagram moeilijk leesbaar was |

### Per type

- **zet**: `oplossing` is een lijst zetten zoals `["a1a8"]`. Met `doel`:
  - `exact` (standaard): precies deze zetten. Zetten van de tegenstander in de lijst speelt de app zelf.
  - `veld` met `doelveld`: elk geldig pad naar dat veld is goed.
  - `slaan` met `doelveld`: het stuk op dat veld slaan.
  - `vrij`: elke geldige zet is goed.
- **velden**: `velden` is een lijst velden, of `"auto:d4"` om de app zelf te laten berekenen welke velden het stuk op d4 bereikt.
- **keuze** en **ruil**: `keuzes` (lijst knoppen), `juist` (nummer, tellen vanaf 0) en `waarom`. Bij `ruil` toont de app ook de waarde van de stukken.
- **mat**: `diepte` 1 of 2. Elk mat is goed, ook een ander dan in `oplossing`. Voor diepte 2 kiest de app de verdediging.
- **slaalles**: één stuk slaat alle stukken van de tegenstander, die niet bewegen. Met `maxZetten` voor 3 sterren.
- **uitspelen**: een gewonnen stelling uitspelen tegen de computer tot mat. Met `maxZetten` als richtwaarde.

## Instellingen en voortgang overzetten

Via het tandwiel rechtsboven: naam, lettertype (standaard, extra leesbaar of dyslexievriendelijk),
lettergrootte en geluid. De voortgang wordt na elke oefening automatisch bewaard op het toestel.

Naar een ander toestel overzetten kan op twee manieren:

1. **Bestand**: tik op "Voortgang bewaren", stuur het bestand door (bv. via mail) en kies het op het andere toestel bij "Bestand kiezen".
2. **Code**: tik op "Maak code" en "Kopieer code", stuur de tekst naar jezelf (bv. via WhatsApp) en plak hem op het andere toestel bij "Code laden".

Kies daarna "Samenvoegen": van elke opdracht blijft het beste resultaat van beide toestellen bewaard.

Voortgang verloren? Bij **Voortgang herstellen** duid je per les aan "Deze les ken ik al". De les telt dan als voltooid en de volgende gaat open.

### Nieuwe oefenvormen (pakket 1)

- **benoem**: `veld` is het juiste antwoord. Het kind tikt een letter en een cijfer.
- **plaats**: `stukken` is het bakje (FEN-letters, hoofdletter is wit), `toon` zijn de juiste velden. Met `doel: "mat"` of `doelStand` (FEN die bereikt moet worden).
- **race**: veldenrace met `duur` (seconden) en `drempels` voor 1, 2 en 3 sterren.
- **zet met `doel: "veiligaanval"`**: elke zet die een stuk van de tegenstander aanvalt vanaf een veld waar het niet geslagen kan worden, is goed. Werkt voor wit en zwart.

### Nieuwe oefenvormen (pakket 2)

- **zet met `doel: "beste"`**: de app rekent met de materiaalrekenaar (js/analyse.js) uit welke zetten niets verliezen. Elke zet die even goed is als de beste, telt als juist. Zo werken Verdedigen, Sla een ongedekt stuk en Schaak opheffen. Extra velden: `moetSlaan: true` (alleen slagzetten) en `fouttekst` (eigen melding bij een slechtere zet).
- **zet met `doel: "schaak"`**: elke zet die schaak geeft is goed. Met `veilig: true` moet het schakende stuk ook veilig staan.
- **plaats met `doel: "veiligaanval"`**: zet het stuk uit het bakje op een veld waar het iets veilig aanvalt. In `toon` staan alle goede velden (voor de hint).
- Is zwart aan zet (`b` in de FEN), dan draait het bord vanzelf mee.
- Een verboden zet bij schaak krijgt een eigen uitleg: "Dan blijft je koning schaak staan."
- Nieuwe generatoren: `pion`, `schaak` (snel, live in de app) en `verdedig`, `ongedekt`, `ophef` (zwaarder: die zijn vooraf gemaakt en staan als vaste extra oefeningen in de missie).
- **velden met `enkelKlik: true`**: één veld aanklikken, meteen gecontroleerd.

### Opbouw en Extra oefenen

- Geef elke oefening een `niveau` (1, 2 of 3). Binnen Zelf oefenen, Mix en Bonus sorteert de app van makkelijk naar moeilijk.
- Een missie mag een blok `extra` hebben: `items` (vaste oefeningen, bv. de rest van een werkboekpagina) en `generatoren`
  (`veldklik`, `benoem`, `bereik`, `slaalles`, `valaan`, `kansla`, met `stukken` en `gewicht`). "Extra oefenen" kiest daaruit
  onbeperkt nieuwe oefeningen. Na elke 12 opgeloste oefeningen wordt het niveau hoger. Extra oefeningen geven 1 XP per ster.

## Uitdaging van vandaag, hints en controle

- **Uitdaging van vandaag** (startpagina): 5 oefeningen uit de lessen die voltooid of als gekend aangeduid zijn. Op dezelfde dag krijgt iedereen dezelfde 5. 2 XP per ster.
- **Hints**: eerst de teksthints, daarna een pijl of een groen veld op het bord. Een hint gebruiken geeft maximaal 2 sterren.
- Boekstellingen worden niet als foto getoond. Ze worden nagebouwd en vooraf gecontroleerd; twijfelgevallen krijgen `"twijfel": true`.

## Sterren en XP

3 sterren zonder fout of hint, 2 met een fout, hint of "Zet terug", 1 na "Toon oplossing". Elke ster is 10 XP.
Een missie is voltooid als alle opdrachten behalve de bonus gedaan zijn.
De volgende missie gaat open bij `minSterren` (standaard 60% van de sterren uit oefenen en mix).

## Licenties

- chess.js: BSD 2-Clause, zie `vendor/chess.js.LICENSE`
- Stukken: cburnett-ontwerp, overgenomen uit react-chessboard (MIT), zie `assets/stukken/`
- OpenDyslexic: Bitstream Vera-licentie, zie `assets/fonts/LICENSE-OpenDyslexic.txt`
- Atkinson Hyperlegible: SIL Open Font License, zie `assets/fonts/`
- Logo en Storm: eigen ontwerp


## De Speelhal (fase A)

- **index.html** is de Speelhal: je rang, je schaakscore, je volgende tegenstander, de Schaakladder en de trofeeënkast. De lessen staan nu in **kamp.html** (Trainingskamp).
- **De ladder** (js/ladder.js): 7 rangen (Pion tot Grootmeester), elk met een tegenstander op 3 sterktes. Win sterkte 1, 2 en 3 (brons, zilver, goud) en je stijgt een rang.
- **De tegenstander** (js/motor.js, rekent in js/motor-worker.js): alfa-bèta-zoeken met slagwisselingen. Sterkte via zoekdiepte, ruis en een kans op een bewuste fout. Geen externe engine, geen GPL.
- **Coach Storm** (js/potje.js): waarschuwt na een zet die iets weggeeft en laat je terugnemen (Pion onbeperkt, daarna 6, 4, 3, 2, 1, 0 keer). Tip-knop met een pijl. Na het potje een terugblik met een link naar de passende les.
- **Schaakscore**: start op 400, stijgt bij winst (meer tegen sterkere tegenstanders, bonus zonder terugnemen), zakt maar 3 punten bij verlies.
- De voortgang van de Speelhal zit in dezelfde opslag (`spel`) en gaat mee bij bewaren, laden en samenvoegen.
- Beelden: assets/spel (webp). Bronbestanden en prompts: projectdocument "beeldprompts-speelhal".
