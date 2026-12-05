// ChesSenne: kleine materiaalrekenaar.
// Kijkt per zet hoeveel materiaal je overhoudt als de tegenstander daarna zo goed mogelijk slaat.
// Zo aanvaardt de app elke goede verdediging, niet alleen de zet uit het boek.
import { Chess } from '../vendor/chess.js';

export const WAARDE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const MAT = 1000;

function materiaal(c, kleur) {
  let s = 0;
  for (const rij of c.board()) for (const v of rij) if (v) s += (v.color === kleur ? 1 : -1) * WAARDE[v.type];
  return s;
}

function kopie(spel) {
  return new Chess(spel.c.fen(), { skipValidation: true });
}

// Slagwisselingen uitrekenen (alleen slagzetten, of alle zetten als je schaak staat).
function heeftKoningen(c) {
  const p = c.fen().split(' ')[0];
  return p.includes('K') && p.includes('k');
}

function rustig(c, alpha, beta, diepte) {
  const kleur = c.turn();
  const schaak = c.inCheck();
  const zetten = c.moves({ verbose: true });
  if (!zetten.length) return schaak ? -MAT : heeftKoningen(c) ? 0 : materiaal(c, kleur);
  if (!schaak) {
    const sta = materiaal(c, kleur);
    if (sta >= beta) return sta;
    if (sta > alpha) alpha = sta;
    if (diepte <= 0) return sta;
  } else if (diepte <= -2) return materiaal(c, kleur);
  const kandidaten = schaak ? zetten : zetten.filter((z) => z.captured || z.promotion);
  kandidaten.sort((a, b) => (WAARDE[b.captured] || 0) - (WAARDE[a.captured] || 0));
  for (const z of kandidaten) {
    c.move(z);
    const s = -rustig(c, -beta, -alpha, diepte - 1);
    c.undo();
    if (s >= beta) return s;
    if (s > alpha) alpha = s;
  }
  return alpha;
}

// Score van elke zet voor de speler aan zet (hoger is beter).
export function zetScores(spel) {
  const c = kopie(spel);
  return c.moves({ verbose: true }).map((z) => {
    c.move(z);
    let s;
    if (!c.moves().length) s = c.inCheck() ? MAT : heeftKoningen(c) ? 0 : -materiaal(c, c.turn());
    else s = -rustig(c, -MAT - 1, MAT + 1, 3);
    c.undo();
    return { uci: z.from + z.to + (z.promotion || ''), van: z.from, naar: z.to, slaat: z.captured, score: s };
  });
}

// De beste zetten (alles binnen een halve pion van de beste).
export function besteZetten(spel) {
  const scores = zetScores(spel);
  if (!scores.length) return { beste: [], max: 0, scores };
  const max = Math.max(...scores.map((s) => s.score));
  return { beste: scores.filter((s) => s.score >= max - 0.5), max, scores };
}

// Wat levert "niets doen" op voor de tegenstander? (Hoeveel kan hij winnen als jij paste?)
export function dreiging(spel) {
  const c = kopie(spel);
  const d = c.fen().split(' ');
  d[1] = d[1] === 'w' ? 'b' : 'w'; d[3] = '-';
  try { c.load(d.join(' '), { skipValidation: true }); } catch { return 0; }
  const voor = materiaal(c, c.turn());
  return rustig(c, -MAT - 1, MAT + 1, 3) - voor;
}

export function stand(spel) {
  return materiaal(kopie(spel), spel.beurt());
}
