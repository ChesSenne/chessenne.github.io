// ChesSenne: de computertegenstander van de Speelhal.
// Alfa-bèta-zoeken met slagwisselingen, stukwaarden en veldtabellen.
// Sterkte wordt geregeld met zoekdiepte, ruis en een kans op een bewuste fout.
import { Chess } from '../vendor/chess.js';

const W = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const MAT = 100000;

// Veldtabellen vanuit wit gezien (a8 eerst, zoals c.board()).
const T = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
  ke: [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50],
};

const alg = (sq) => 'abcdefgh'[sq & 15] + (8 - (sq >> 4));
const CAPTURE = 2, PROMOTION = 16, EP = 8;

// Score vanuit de speler aan zet. Werkt rechtstreeks op het interne 0x88-bord (snel).
export function evalueer(c) {
  const bord = c._board;
  let s = 0, zwaar = 0;
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const v = bord[sq]; if (v && (v.type === 'q' || v.type === 'r')) zwaar += W[v.type];
  }
  const eindspel = zwaar <= 1400;
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const v = bord[sq]; if (!v) continue;
    const rij = sq >> 4, kol = sq & 15;
    const idx = v.color === 'w' ? rij * 8 + kol : (7 - rij) * 8 + kol;
    const tab = v.type === 'k' && eindspel ? T.ke : T[v.type];
    const w = W[v.type] + tab[idx];
    s += v.color === 'w' ? w : -w;
  }
  return c._turn === 'w' ? s : -s;
}

function volgorde(z) {
  let s = 0;
  if (z.flags & (CAPTURE | EP)) s += 10 * W[z.captured || 'p'] - W[z.piece] + 10000;
  if (z.flags & PROMOTION) s += 9000;
  return -s;
}

class Zoeker {
  constructor(c, deadline) { this.c = c; this.deadline = deadline; this.knopen = 0; this.stop = false; }

  tijd() { if ((++this.knopen & 511) === 0 && Date.now() > this.deadline) this.stop = true; return this.stop; }

  rustig(alpha, beta, diepte) {
    if (this.tijd()) return 0;
    const sta = evalueer(this.c);
    if (sta >= beta) return sta;
    if (sta > alpha) alpha = sta;
    if (diepte <= 0) return sta;
    const zetten = this.c._moves().filter((z) => z.flags & (CAPTURE | EP | PROMOTION)).sort((a, b) => volgorde(a) - volgorde(b));
    for (const z of zetten) {
      this.c._makeMove(z);
      const s = -this.rustig(-beta, -alpha, diepte - 1);
      this.c._undoMove();
      if (this.stop) return 0;
      if (s >= beta) return s;
      if (s > alpha) alpha = s;
    }
    return alpha;
  }

  zoek(diepte, alpha, beta, ply, metRust) {
    if (this.tijd()) return 0;
    const zetten = this.c._moves();
    if (!zetten.length) return this.c._isKingAttacked(this.c._turn) ? -MAT + ply : 0;
    if (this.c._halfMoves >= 100) return 0;
    if (diepte <= 0) return metRust ? this.rustig(alpha, beta, 6) : evalueer(this.c);
    zetten.sort((a, b) => volgorde(a) - volgorde(b));
    for (const z of zetten) {
      this.c._makeMove(z);
      const s = -this.zoek(diepte - 1, -beta, -alpha, ply + 1, metRust);
      this.c._undoMove();
      if (this.stop) return 0;
      if (s >= beta) return s;
      if (s > alpha) alpha = s;
    }
    return alpha;
  }
}

// Sterkte per niveau (0 tot 20): rang * 3 + ster.
export function instellingen(niveau) {
  const n = Math.max(0, Math.min(20, niveau));
  const diepte = n < 3 ? 1 : n < 6 ? 2 : n < 12 ? 3 : n < 18 ? 4 : 5;
  const ruis = [380, 300, 240, 170, 140, 110, 85, 65, 50, 38, 28, 20, 14, 10, 6, 4, 2, 0, 0, 0, 0][n];
  const blunder = [0.30, 0.24, 0.18, 0.13, 0.10, 0.08, 0.06, 0.05, 0.04, 0.03, 0.02, 0.015, 0.01, 0.005, 0, 0, 0, 0, 0, 0, 0][n];
  const rust = n >= 3;
  const tijd = Math.min(2500, 400 + n * 100);
  return { diepte, ruis, blunder, rust, tijd };
}

// Kies een zet voor de speler aan zet. Geeft { zet: 'e2e4', score } terug.
export function kiesZet(fen, niveau, toeval = Math.random) {
  const c = new Chess(fen);
  const zetten = c._moves();
  if (!zetten.length) return null;
  const inst = instellingen(niveau);
  const uci = (z) => alg(z.from) + alg(z.to) + (z.promotion || '');

  // Een bewuste fout: een willekeurige zet (maar een mat in 1 laten zelfs de zwakste bots niet liggen? Ja, die mogen dat).
  if (toeval() < inst.blunder) {
    const z = zetten[Math.floor(toeval() * zetten.length)];
    return { zet: uci(z), score: 0, fout: true };
  }

  const deadline = Date.now() + inst.tijd;
  let scores = zetten.map((z) => ({ z, s: 0 }));
  // Iteratief verdiepen: elke diepte die volledig klaar is, telt.
  for (let d = 1; d <= inst.diepte; d++) {
    const zk = new Zoeker(c, deadline);
    const nieuw = [];
    const orde = [...scores].sort((a, b) => b.s - a.s);
    for (const { z } of orde) {
      c._makeMove(z);
      const s = -zk.zoek(d - 1, -MAT - 1, MAT + 1, 1, inst.rust);
      c._undoMove();
      if (zk.stop) break;
      nieuw.push({ z, s });
    }
    if (zk.stop && d > 1) break;
    if (nieuw.length === zetten.length) scores = nieuw;
    if (zk.stop) break;
  }
  // Ruis toevoegen, maar een gevonden mat speelt elke bot vanaf rang 2.
  let beste = null, besteWaarde = -Infinity;
  for (const { z, s } of scores) {
    const matGevonden = s > MAT - 100;
    const w = s + (matGevonden && niveau >= 3 ? 50000 : 0) + (toeval() * 2 - 1) * inst.ruis;
    if (w > besteWaarde) { besteWaarde = w; beste = { z, s }; }
  }
  return { zet: uci(beste.z), score: beste.s, fout: false };
}

export function materiaal(fen) {
  const c = new Chess(fen); let s = 0;
  for (const rij of c.board()) for (const v of rij) if (v) s += (v.color === 'w' ? 1 : -1) * W[v.type];
  return s;
}
