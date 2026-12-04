// ChesSenne: maakt onbeperkt nieuwe oefeningen voor "Extra oefenen".
// Elke oefening wordt met de echte schaakregels gecontroleerd voor ze getoond wordt.
import { Spel } from './regels.js';

const FILES = 'abcdefgh';
const NAAM = { p: 'pion', n: 'paard', b: 'loper', r: 'toren', q: 'dame', k: 'koning' };
const LEEG = '8/8/8/8/8/8/8/8 w - - 0 1';
// "de toren", "het paard", "de witte toren", "het witte paard"
const lw = (l, bijv = '') => { const t = l.toLowerCase(); return `${t === 'n' ? 'het' : 'de'} ${bijv ? bijv + ' ' : ''}${NAAM[t]}`; };

const r = (n) => Math.floor(Math.random() * n);
const kies = (lijst) => lijst[r(lijst.length)];
const veld = (f, rij) => FILES[f] + rij;
const alleVelden = () => { const v = []; for (let f = 0; f < 8; f++) for (let k = 1; k <= 8; k++) v.push(veld(f, k)); return v; };
let teller = 0;
const nieuwId = (soort) => `GEN-${soort}-${Date.now().toString(36)}-${(teller++).toString(36)}`;

// Bouw een FEN uit een lijst [veld, letter]
function maakFen(stukken, beurt = 'w') {
  const bord = Array.from({ length: 8 }, () => Array(8).fill(''));
  for (const [v, l] of stukken) bord[8 - parseInt(v[1], 10)][FILES.indexOf(v[0])] = l;
  const rijen = bord.map((rij) => {
    let s = '', leeg = 0;
    for (const c of rij) { if (!c) leeg++; else { if (leeg) s += leeg; leeg = 0; s += c; } }
    return s + (leeg ? leeg : '');
  });
  return `${rijen.join('/')} ${beurt} - - 0 1`;
}

// Vrije velden, eventueel zonder rij 1 en 8 (voor pionnen)
function vrijVeld(bezet, zonderRand = false) {
  for (let i = 0; i < 200; i++) {
    const v = veld(r(8), 1 + r(8));
    if (bezet.has(v)) continue;
    if (zonderRand && (v[1] === '1' || v[1] === '8')) continue;
    return v;
  }
  return null;
}

// Niveau: 1 = makkelijk, 2 = gemiddeld, 3 = moeilijk. Hoe hoger, hoe meer stukken in de weg.
const GENERATOREN = {
  veldklik({ niveau = 1 }) {
    // niveau 1: randvelden en hoeken, daarna overal
    const rand = alleVelden().filter((v) => 'ah'.includes(v[0]) || '18'.includes(v[1]));
    const v = niveau === 1 ? kies(rand) : kies(alleVelden());
    return { id: nieuwId('veldklik'), type: 'velden', enkelKlik: true, titel: 'Vind het veld', fen: LEEG, opdracht: `Klik op veld ${v}.`, velden: [v], hints: [`Zoek eerst de letter ${v[0]} onderaan, ga dan omhoog tot rij ${v[1]}.`] };
  },

  benoem({ niveau = 1 }) {
    const letters = niveau === 1 ? 'RQK' : 'RNBQKP';
    const l = kies(letters.split(''));
    const zwart = niveau >= 2 && r(2) === 0;
    const v = vrijVeld(new Set(), l === 'P');
    const stukken = [[v, zwart ? l.toLowerCase() : l]];
    if (niveau >= 2) for (let i = 0; i < 2; i++) { const w = vrijVeld(new Set(stukken.map((s) => s[0])), true); stukken.push([w, kies('pnbrPNBR'.split(''))]); }
    return { id: nieuwId('benoem'), type: 'benoem', titel: 'Hoe heet dit veld?', fen: maakFen(stukken), veld: v, markeer: { oranje: [v] }, opdracht: `Op welk veld staat ${lw(l, zwart ? 'zwarte' : 'witte')}?`, hints: ['Eerst de letter (onderaan), dan het cijfer (opzij).'] };
  },

  bereik({ stukken = 'RBQNK', niveau = 1 }) {
    for (let poging = 0; poging < 50; poging++) {
      const l = kies(stukken.split(''));
      const v = vrijVeld(new Set());
      const lijst = [[v, l]];
      const bezet = new Set([v]);
      const blokkers = niveau === 1 ? 0 : niveau === 2 ? 1 + r(2) : 2 + r(3);
      for (let i = 0; i < blokkers; i++) {
        const w = vrijVeld(bezet, true); bezet.add(w);
        lijst.push([w, kies(['P', 'N', 'B', 'p', 'n', 'b', 'r'])]);
      }
      const fen = maakFen(lijst);
      const spel = new Spel(fen);
      const n = spel.bereik(v).length;
      if (n < 2) continue;
      const tekst = blokkers ? 'Let op: eigen stukken houden je tegen, stukken van zwart mag je slaan.' : '';
      return { id: nieuwId('bereik'), type: 'velden', titel: `Waar kan ${lw(l)} naartoe?`, fen, velden: `auto:${v}`, uitleg: tekst, opdracht: `Klik alle velden aan waar ${lw(l)} naartoe kan. Druk dan op Controleer.`, hints: ['Volg elke richting tot je de rand of een ander stuk raakt.'] };
    }
    return GENERATOREN.veldklik({ niveau });
  },

  slaalles({ stukken = 'RBQN', niveau = 1 }) {
    const doelen = niveau === 1 ? 2 : niveau === 2 ? 3 : 4 + r(2);
    for (let poging = 0; poging < 80; poging++) {
      const l = kies(stukken.split(''));
      const start = vrijVeld(new Set(), true);
      const pad = [];
      const bezet = new Set([start]);
      let nu = start, ok = true;
      for (let i = 0; i < doelen; i++) {
        const s = new Spel(maakFen([[nu, l]]));
        const opties = s.bereik(nu).filter((v) => !bezet.has(v) && v[1] !== '1' && v[1] !== '8');
        if (!opties.length) { ok = false; break; }
        const v = kies(opties); pad.push(nu + v); bezet.add(v); nu = v;
      }
      if (!ok) continue;
      const pionnen = pad.map((z) => [z.slice(2, 4), 'p']);
      const fen = maakFen([[start, l], ...pionnen]);
      // Controleer of het pad werkt met alle pionnen op het bord
      const test = new Spel(fen); let geldig = true;
      for (const z of pad) { if (!test.doe(z)) { geldig = false; break; } test.geefBeurt('w'); }
      if (!geldig) continue;
      return { id: nieuwId('slaalles'), type: 'slaalles', titel: 'Sla ze allemaal', fen, maxZetten: doelen, oplossing: pad, opdracht: `Sla alle zwarte pionnen met je ${NAAM[l.toLowerCase()]}. De pionnen bewegen niet. Lukt het in ${doelen} zetten?`, hints: ['Zoek eerst een pion die je meteen kan slaan.', 'Denk vooruit: van welk veld kan je de volgende pion pakken?'] };
    }
    return GENERATOREN.bereik({ niveau });
  },

  valaan({ stukken = 'RBQN', niveau = 1 }) {
    for (let poging = 0; poging < 120; poging++) {
      const l = kies(stukken.split(''));
      const bezet = new Set();
      const v = vrijVeld(bezet, true); bezet.add(v);
      const lijst = [[v, l]];
      const aantal = niveau === 1 ? 1 : niveau === 2 ? 2 : 3;
      for (let i = 0; i < aantal; i++) { const w = vrijVeld(bezet, true); bezet.add(w); lijst.push([w, kies(['n', 'b', 'r', 'q', 'p'])]); }
      const fen = maakFen(lijst);
      const spel = new Spel(fen);
      const oplossingen = veiligeAanvallen(spel, v);
      if (!oplossingen.length) continue;
      // Er mag nu nog niets aangevallen zijn en het stuk mag niets kunnen slaan, anders is het te makkelijk.
      if (spel.zettenVan(v).some((z) => z.captured)) continue;
      return { id: nieuwId('valaan'), type: 'zet', doel: 'veiligaanval', titel: 'Val veilig aan', fen, oplossing: [oplossingen[0]], opdracht: `Zet je ${NAAM[l.toLowerCase()]} zo dat hij een zwart stuk aanvalt, op een veld waar zwart hem niet kan slaan.`, hints: ['Kijk eerst welke velden zwart allemaal aanvalt. Daar mag je niet staan.'] };
    }
    return GENERATOREN.bereik({ niveau });
  },

  kansla({ stukken = 'RBQN', niveau = 1 }) {
    for (let poging = 0; poging < 60; poging++) {
      const l = kies(stukken.split(''));
      const bezet = new Set();
      const v = vrijVeld(bezet, true); bezet.add(v);
      const doel = vrijVeld(bezet, true); bezet.add(doel);
      const dl = kies(['n', 'b', 'r', 'q']);
      const lijst = [[v, l], [doel, dl]];
      if (niveau >= 2) { const w = vrijVeld(bezet, true); lijst.push([w, kies(['P', 'p', 'N'])]); }
      const spel = new Spel(maakFen(lijst));
      const kan = spel.zettenVan(v).some((z) => z.to === doel);
      if (!kan && r(3) > 0 && niveau === 1) continue; // op niveau 1 vaker "ja"
      return { id: nieuwId('kansla'), type: 'keuze', titel: 'Kan het?', fen: maakFen(lijst), markeer: { oranje: [v], rood: [doel] }, opdracht: `Kan ${lw(l, 'witte')} ${lw(dl, 'zwarte')} slaan?`, keuzes: ['Ja', 'Nee'], juist: kan ? 0 : 1, waarom: kan ? 'Ja, de weg is vrij.' : 'Nee, dat kan niet. Kijk hoe dit stuk beweegt, en of er iets in de weg staat.', hints: ['Volg de looprichtingen van je stuk.'] };
    }
    return GENERATOREN.kansla({ stukken, niveau: 2 });
  },
};

// Alle zetten van het stuk op veld v die een zwart stuk aanvallen op een veilig veld (geen slagzet).
export function veiligeAanvallen(spel, v) {
  const res = [];
  for (const z of spel.zettenVan(v)) {
    if (z.captured) continue;
    spel.doe(z);
    const aanval = valtAan(spel, z.to);
    const veilig = !spel.aangevallen(z.to, 'b');
    spel.terug();
    if (aanval && veilig) res.push(z.from + z.to);
  }
  return res;
}

export function valtAan(spel, v) {
  return spel.bereik(v).some((w) => { const s = spel.stuk(w); return s && s.color === 'b'; });
}

// Kies een nieuwe oefening uit de bak: vaste oefeningen uit het boek en gemaakte oefeningen door elkaar.
export function volgendeExtra(extra, niveau = 1, gezien = new Set()) {
  const vast = (extra.items || []).filter((it) => !gezien.has(it.id) && (it.niveau || 1) <= niveau + 1);
  const gens = extra.generatoren || [];
  if (vast.length && (!gens.length || Math.random() < 0.5)) return { ...kies(vast) };
  if (!gens.length) return extra.items && extra.items.length ? { ...kies(extra.items) } : null;
  const totaal = gens.reduce((s, g) => s + (g.gewicht || 1), 0);
  let x = Math.random() * totaal;
  for (const g of gens) { x -= g.gewicht || 1; if (x <= 0) return GENERATOREN[g.soort]({ ...g, niveau }); }
  return GENERATOREN[gens[0].soort]({ ...gens[0], niveau });
}

export { GENERATOREN };
