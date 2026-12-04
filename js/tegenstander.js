// ChesSenne: eenvoudige eigen tegenstander (geen externe engine).
// Doel: een eerlijke verdediger voor eindspelletjes zoals koning en dame tegen koning.
import { WAARDE } from './regels.js';

function randAfstand(veld) {
  const f = veld.charCodeAt(0) - 97, r = parseInt(veld[1], 10) - 1;
  return Math.min(f, 7 - f, r, 7 - r);
}

// Kies een antwoordzet voor de kant die aan zet is.
export function kiesVerdediging(spel) {
  const zetten = spel.alleZetten();
  if (!zetten.length) return null;
  let beste = null, besteScore = -Infinity;
  for (const z of zetten) {
    let score = Math.random() * 0.5;
    spel.doe(z);
    // 1. Een stuk slaan dat niet gedekt is, is altijd goed.
    if (z.captured) {
      const gedekt = spel.aangevallen(z.to, spel.beurt());
      score += gedekt ? -2 : 20 + WAARDE[z.captured];
    }
    // 2. Een zet die mat toelaat in 1, is slecht.
    if (spel.gedwongenMat(1)) score -= 50;
    // 3. Koning liefst in het midden en met veel vrije velden.
    if (z.piece === 'k') score += randAfstand(z.to) * 2;
    const vrij = spel.alleZetten().length; // zetten van de aanvaller: minder is beter voor ons
    score -= vrij * 0.05;
    spel.terug();
    // vluchtvelden van de verdediger na de zet tellen
    if (score > besteScore) { besteScore = score; beste = z; }
  }
  return beste;
}

// Kies in een mat-in-2-oefening een antwoord dat het langst weerstand biedt.
export function kiesAntwoordInMatOefening(spel, voorkeur) {
  const zetten = spel.alleZetten();
  if (!zetten.length) return null;
  if (voorkeur) {
    const v = zetten.find((z) => z.from + z.to === voorkeur.slice(0, 4));
    if (v) return v;
  }
  // liefst een zet waarna nog geen mat in 1 mogelijk is (zou niet mogen bestaan na een juiste eerste zet)
  for (const z of zetten) {
    spel.doe(z);
    const matIn1 = spel.gedwongenMat(1);
    spel.terug();
    if (!matIn1) return z;
  }
  return zetten[Math.floor(Math.random() * zetten.length)];
}
