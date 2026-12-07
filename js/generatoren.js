// ChesSenne: maakt onbeperkt nieuwe oefeningen voor "Extra oefenen".
// Elke oefening wordt met de echte schaakregels gecontroleerd voor ze getoond wordt.
import { Spel } from './regels.js';
import { Chess } from '../vendor/chess.js';
import { besteZetten, dreiging, stand } from './analyse.js';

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

  pion({ niveau = 1 }) {
    for (let poging = 0; poging < 80; poging++) {
      const zwart = niveau >= 2 && r(2) === 0;
      const rij = niveau === 1 ? (zwart ? 7 : 2) : 2 + r(6);
      const v = veld(r(8), rij);
      const lijst = [[v, zwart ? 'p' : 'P']];
      const bezet = new Set([v]);
      const voor = zwart ? -1 : 1;
      const f = FILES.indexOf(v[0]);
      const extra = niveau === 1 ? r(2) : niveau === 2 ? 2 : 3;
      const kandidaten = [];
      for (const df of [-1, 0, 1]) for (const dr of [1, 2]) {
        const ff = f + df, rr = rij + voor * dr;
        if (ff >= 0 && ff < 8 && rr >= 2 && rr <= 7) kandidaten.push(veld(ff, rr));
      }
      for (let i = 0; i < extra && kandidaten.length; i++) {
        const w = kandidaten.splice(r(kandidaten.length), 1)[0];
        if (bezet.has(w)) continue; bezet.add(w);
        lijst.push([w, kies(zwart ? ['N', 'B', 'R', 'P', 'p', 'n'] : ['n', 'b', 'r', 'p', 'P', 'N'])]);
      }
      const fen = maakFen(lijst, zwart ? 'b' : 'w');
      const spel = new Spel(fen);
      if (!spel.bereik(v).length) continue;
      return { id: nieuwId('pion'), type: 'velden', titel: `Waar kan de ${zwart ? 'zwarte' : 'witte'} pion naartoe?`, fen, velden: `auto:${v}`, markeer: { oranje: [v] }, opdracht: `Klik alle velden aan waar de ${zwart ? 'zwarte' : 'witte'} pion naartoe kan. Druk dan op Controleer.`, hints: ['Rechtdoor gaan, schuin slaan. Vanaf de beginrij mag de pion ook twee stappen.'] };
    }
    return GENERATOREN.bereik({ stukken: 'RBN', niveau });
  },

  verdedig({ niveau = 1 }) {
    const t0 = Date.now();
    for (let poging = 0; poging < 2000 && Date.now() - t0 < 600; poging++) {
      const st = echteStelling(niveau, 'verdedig');
      if (!st) continue;
      const { fen, spel } = st;
      if (spel.schaak()) continue;
      if (!stukkenVan(spel, 'w').some(([v, t]) => t !== 'k' && t !== 'p' && hangt(spel, v, t))) continue;
      if (dreiging(spel) < 3) continue;
      const { beste, max } = besteZetten(spel);
      if (!beste.length || max < stand(spel) - 0.5) continue;
      if (beste.some((b) => b.slaat) && niveau === 1 && r(2)) continue;
      return { id: nieuwId('verdedig'), type: 'zet', doel: 'beste', titel: 'Red je stuk', fen, oplossing: [beste[0].uci], opdracht: 'Zwart valt een stuk van je aan. Verdedig het: ga weg, dek het of sla de aanvaller.', hints: ['Welk wit stuk staat aangevallen en is niet gedekt?', 'Kan je het wegzetten op een veilig veld, of er een ander stuk naast zetten dat het dekt?'] };
    }
    return GENERATOREN.valaan({ niveau });
  },

  ongedekt({ niveau = 1 }) {
    const t0 = Date.now();
    for (let poging = 0; poging < 2000 && Date.now() - t0 < 600; poging++) {
      const st = echteStelling(niveau, 'ongedekt');
      if (!st) continue;
      const { fen, spel } = st;
      if (spel.schaak()) continue;
      if (!spel.alleZetten().some((z) => z.captured && z.captured !== 'p' && !spel.c.attackers(z.to, 'b').length)) continue;
      const { beste, max } = besteZetten(spel);
      if (!beste.length || max - stand(spel) < 1 || !beste.every((b) => b.slaat)) continue;
      // er moet ook een slagzet zijn die slecht is (een gedekt stuk), anders is het te makkelijk
      if (niveau >= 2 && !spel.alleZetten().some((z) => z.captured && !beste.some((b) => b.van === z.from && b.naar === z.to))) continue;
      return { id: nieuwId('ongedekt'), type: 'zet', doel: 'beste', moetSlaan: true, titel: 'Sla een ongedekt stuk', fen, oplossing: [beste[0].uci], opdracht: 'Sla een stuk van zwart dat niet gedekt is. Zo win je materiaal.', hints: ['Welke zwarte stukken kan je slaan?', 'Kijk per stuk: kan zwart na het slaan terugslaan?'] };
    }
    return GENERATOREN.kansla({ niveau });
  },

  schaak({ niveau = 1 }) {
    const t0 = Date.now();
    for (let poging = 0; poging < 2000 && Date.now() - t0 < 600; poging++) {
      const st = echteStelling(niveau, 'schaak');
      if (!st) continue;
      const { fen, spel } = st;
      if (spel.schaak()) continue;
      const veilig = niveau >= 2;
      const goed = [], slecht = [];
      for (const z of spel.alleZetten()) {
        spel.doe(z);
        if (spel.schaak()) (staatVeilig(spel, z.to) ? goed : slecht).push(z.from + z.to + (z.promotion || ''));
        spel.terug();
      }
      if (!goed.length || goed.length > 3) continue;
      if (veilig && !slecht.length) continue;
      return { id: nieuwId('schaak'), type: 'zet', doel: 'schaak', veilig, titel: veilig ? 'Geef veilig schaak' : 'Geef schaak', fen, oplossing: [goed[0]], opdracht: veilig ? 'Geef schaak, op een veld waar zwart je stuk niet kan slaan.' : 'Geef schaak aan de zwarte koning.', hints: ['Welke van je stukken kan de zwarte koning aanvallen?'] };
    }
    return GENERATOREN.valaan({ niveau });
  },

  ophef({ niveau = 1 }) {
    const t0 = Date.now();
    for (let poging = 0; poging < 3000 && Date.now() - t0 < 600; poging++) {
      const st = echteStelling(niveau, 'ophef');
      if (!st) continue;
      const { fen, spel } = st;
      if (!spel.schaak() || spel.mat()) continue;
      if (spel.c.attackers(spel.c.findPiece({ type: 'k', color: 'w' })[0], 'b').length !== 1) continue;
      const { beste, scores } = besteZetten(spel);
      if (!beste.length) continue;
      if (niveau >= 2 && scores.length - beste.length < 1) continue;
      return { id: nieuwId('ophef'), type: 'zet', doel: 'beste', titel: 'Hef het schaak op', fen, oplossing: [beste[0].uci], opdracht: 'Je koning staat schaak. Hef het schaak op zonder iets weg te geven.', fouttekst: 'Zo hef je het schaak wel op, maar dan verlies je iets. Er is een betere manier.', hints: ['Drie manieren: weggaan, slaan of een stuk ertussen zetten.'] };
    }
    return GENERATOREN.valaan({ niveau });
  },


  // Mat in één: zwarte koning aan de rand, wit heeft een paar stukken. Precies 1 tot 3 matzetten.
  matin1({ niveau = 1 }) {
    const t0 = Date.now();
    for (let poging = 0; poging < 4000 && Date.now() - t0 < 700; poging++) {
      const bezet = new Set(), lijst = [];
      const rand = alleVelden().filter((v) => 'ah'.includes(v[0]) || '18'.includes(v[1]));
      const zk = kies(rand); bezet.add(zk); lijst.push([zk, 'k']);
      const zet = (l) => { const v = vrijVeld(bezet, l.toLowerCase() === 'p'); if (!v) return; bezet.add(v); lijst.push([v, l]); };
      zet('K');
      const wit = niveau === 1 ? [kies(['Q', 'R'])] : niveau === 2 ? [kies(['Q', 'R']), kies(['R', 'B', 'N'])] : [kies(['Q', 'R']), kies(['R', 'B', 'N']), kies(['B', 'N', 'P'])];
      wit.forEach(zet);
      if (niveau >= 2) for (let i = 0; i < niveau - 1; i++) zet(kies(['p', 'p', 'n', 'b']));
      const fen = maakFen(lijst, 'w');
      let c; try { c = new Chess(fen); } catch { continue; }
      if (c.inCheck()) continue;
      { const d0 = fen.split(' '); d0[1] = 'b'; try { if (new Chess(d0.join(' ')).inCheck()) continue; } catch { continue; } }
      const mat = [];
      for (const z of c.moves({ verbose: true })) { if (z.piece === 'k') continue; c.move(z); if (c.isCheckmate()) mat.push(z.from + z.to + (z.promotion || '')); c.undo(); }
      if (!mat.length || mat.length > 3) continue;
      // de zwarte koning moet nog kunnen bewegen: anders is het te makkelijk of pat-achtig
      const d = fen.split(' '); d[1] = 'b';
      try { const c2 = new Chess(d.join(' ')); if (!c2.moves().length) continue; } catch { continue; }
      return { id: nieuwId('matin1'), type: 'mat', titel: 'Mat in één', fen, oplossing: [mat[0]], opdracht: 'Wit speelt en zet mat in één zet.', hints: ['Naar welke velden kan de zwarte koning nog? Je zet moet ze allemaal afpakken.', 'Kan zwart je stuk slaan? Dan moet het gedekt staan.'] };
    }
    return GENERATOREN.schaak({ niveau });
  },

  // Mat bedenken: zet het stuk uit het bakje zo neer dat het mat is.
  matbedenk({ niveau = 1 }) {
    for (let poging = 0; poging < 30; poging++) {
      const it = GENERATOREN.matin1({ niveau });
      if (it.type !== 'mat') continue;
      const van = it.oplossing[0].slice(0, 2), naar = it.oplossing[0].slice(2, 4);
      const c = new Chess(it.fen);
      const stuk = c.get(van);
      if (!stuk || stuk.type === 'k' || stuk.type === 'p') continue;
      c.remove(van);
      const fen = c.fen().split(' '); fen[1] = 'w';
      const letter = stuk.type.toUpperCase();
      return { id: nieuwId('matbedenk'), type: 'plaats', doel: 'mat', titel: 'Mat bedenken', fen: fen.join(' '), stukken: [letter], toon: [naar], opdracht: `Zet ${lw(letter, 'witte')} zo op het bord dat zwart mat staat.`, hints: ['Waar kan de koning nog heen? Je stuk moet schaak geven en die velden afpakken.'] };
    }
    return GENERATOREN.matin1({ niveau });
  },

  // Voordelige ruil: zoek de slagzet die het meeste oplevert.
  ruil({ niveau = 1 }) {
    const t0 = Date.now();
    for (let poging = 0; poging < 3000 && Date.now() - t0 < 700; poging++) {
      const st = echteStelling(Math.min(3, niveau + 1), 'ruil');
      if (!st) continue;
      const { fen, spel } = st;
      if (spel.schaak()) continue;
      // snel voorfilter: is er een slagzet op een ongedekt of duurder stuk?
      const kans = spel.alleZetten().some((z) => z.captured && (W[z.captured] > W[z.piece] || !spel.c.attackers(z.to, 'b').length));
      if (!kans) continue;
      const { beste, max } = besteZetten(spel);
      if (max < 2 || !beste.length || !beste.every((b) => b.slaat)) continue;
      return { id: nieuwId('ruil'), type: 'zet', doel: 'beste', moetSlaan: true, titel: 'Voordelige ruil', fen, oplossing: [beste[0].uci], opdracht: 'Zoek de slagzet die je het meeste punten oplevert.', fouttekst: 'Daar win je minder, of je verliest zelfs iets. Tel: dame 9, toren 5, loper en paard 3, pion 1.', hints: ['Zoek eerst ALLE slagzetten.', 'Wat slaat zwart terug? Tel wat je wint en wat je verliest.'] };
    }
    return GENERATOREN.ongedekt({ niveau });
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

// Alle stukken van een kleur: [veld, type]
function stukkenVan(spel, kleur) {
  const uit = [];
  spel.c.board().forEach((rij) => rij.forEach((v) => { if (v && v.color === kleur) uit.push([v.square, v.type]); }));
  return uit;
}
// Staat dit stuk in gevaar? (aangevallen en niet gedekt, of aangevallen door iets goedkopers)
const W = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
function hangt(spel, v, type) {
  const tegen = spel.c.attackers(v, 'b');
  if (!tegen.length) return false;
  if (!spel.c.attackers(v, 'w').length) return true;
  return tegen.some((a) => W[spel.c.get(a).type] < W[type]);
}

// Een echte stelling met twee koningen. Wit aan zet. Soort bepaalt welke stukken er komen.
function echteStelling(niveau, soort) {
  const bezet = new Set();
  const lijst = [];
  const zet = (l, zonderRand = l.toLowerCase() === 'p') => { const v = vrijVeld(bezet, zonderRand); if (!v) return null; bezet.add(v); lijst.push([v, l]); return v; };
  const wk = zet('K', false);
  let zk;
  for (let i = 0; i < 30; i++) { zk = vrijVeld(bezet); if (Math.abs(FILES.indexOf(zk[0]) - FILES.indexOf(wk[0])) > 1 || Math.abs(+zk[1] - +wk[1]) > 1) break; }
  bezet.add(zk); lijst.push([zk, 'k']);
  const stuks = { 1: [2, 2], 2: [3, 3], 3: [4, 4] }[niveau] || [2, 2];
  const wit = ['Q', 'R', 'R', 'B', 'N', 'N', 'P', 'P', 'P'];
  const zw = ['q', 'r', 'r', 'b', 'b', 'n', 'n', 'p', 'p', 'p'];
  const trek = (pot, n) => { const p = [...pot]; for (let i = 0; i < n && p.length; i++) zet(p.splice(r(p.length), 1)[0]); };
  trek(wit, stuks[0]); trek(zw, stuks[1]);
  const fen = maakFen(lijst, 'w');
  try { new Chess(fen); } catch { return null; }
  return { fen, spel: new Spel(fen) };
}

// Alle zetten van het stuk op veld v die een zwart stuk aanvallen op een veilig veld (geen slagzet).
export function veiligeAanvallen(spel, v) {
  const res = [];
  for (const z of spel.zettenVan(v)) {
    if (z.captured) continue;
    spel.doe(z);
    const aanval = valtAan(spel, z.to);
    const veilig = !spel.aangevallen(z.to, z.color === 'w' ? 'b' : 'w');
    spel.terug();
    if (aanval && veilig) res.push(z.from + z.to);
  }
  return res;
}

export function valtAan(spel, v) {
  const eigen = spel.stuk(v); if (!eigen) return false;
  return spel.bereik(v).some((w) => { const s = spel.stuk(w); return s && s.color !== eigen.color && s.type !== 'k'; });
}
// Staat het stuk op v veilig (de tegenstander kan het niet slaan)?
export function staatVeilig(spel, v) {
  const eigen = spel.stuk(v); return !!eigen && !spel.aangevallen(v, eigen.color === 'w' ? 'b' : 'w');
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
