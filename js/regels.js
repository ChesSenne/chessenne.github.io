// ChesSenne: dunne laag rond chess.js. Werkt ook met leerstellingen zonder koning.
import { Chess } from '../vendor/chess.js';

export const WAARDE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function heeftBeideKoningen(fen) {
  const stand = fen.split(' ')[0];
  return stand.includes('K') && stand.includes('k');
}

export function volledigeFen(fen) {
  const d = fen.trim().split(/\s+/);
  while (d.length < 6) d.push(['w', '-', '-', '0', '1'][d.length - 1]);
  return d.join(' ');
}

export class Spel {
  constructor(fen) { this.laad(fen); }

  laad(fen) {
    this.startFen = volledigeFen(fen);
    this.echt = heeftBeideKoningen(this.startFen);
    this.c = new Chess(this.startFen, { skipValidation: !this.echt });
  }

  fen() { return this.c.fen(); }
  bord() { return this.c.board(); }
  beurt() { return this.c.turn(); }
  stuk(veld) { return this.c.get(veld) || null; }

  zettenVan(veld) {
    return this.c.moves({ square: veld, verbose: true });
  }

  alleZetten() { return this.c.moves({ verbose: true }); }

  // Kan het stuk zo bewegen als we de eigen koning even vergeten? (voor uitleg bij een verboden zet)
  kanBewegen(van, naar) {
    const veld = (sq) => 'abcdefgh'[sq & 15] + (8 - (sq >> 4));
    try { return this.c._moves({ legal: false, square: van }).some((m) => veld(m.to) === naar); } catch { return false; }
  }

  vind(van, naar) {
    const z = this.zettenVan(van).filter((m) => m.to === naar);
    if (!z.length) return null;
    return z.find((m) => m.promotion === 'q') || z[0];
  }

  doe(zet) {
    // zet: {from,to,promotion} of 'e2e4'
    if (typeof zet === 'string') zet = { from: zet.slice(0, 2), to: zet.slice(2, 4), promotion: zet[4] };
    try { return this.c.move(zet); } catch { return null; }
  }

  terug() { return this.c.undo(); }

  // Een stuk neerzetten of weghalen (voor "plaats een stuk"). letter: FEN-letter, hoofdletter = wit.
  plaats(veld, letter) {
    const kleur = letter === letter.toUpperCase() ? 'w' : 'b';
    const ok = this.c.put({ type: letter.toLowerCase(), color: kleur }, veld);
    this.echt = heeftBeideKoningen(this.c.fen());
    return ok;
  }

  verwijder(veld) { const s = this.c.remove(veld); this.echt = heeftBeideKoningen(this.c.fen()); return s; }

  // Alleen het stukkengedeelte van de FEN, om stellingen te vergelijken.
  stand() { return this.c.fen().split(' ')[0]; }

  // Zet de beurt terug naar een kleur (voor oefeningen waar de andere kant niet zet).
  geefBeurt(kleur) {
    const d = this.c.fen().split(' ');
    if (d[1] === kleur) return;
    d[1] = kleur; d[3] = '-';
    this.c.load(d.join(' '), { skipValidation: true });
  }

  mat() { return this.echt && this.c.isCheckmate(); }
  pat() { return this.echt && this.c.isStalemate(); }
  schaak() { return this.echt && this.c.isCheck(); }

  aantalStukken(kleur) {
    let n = 0;
    for (const rij of this.c.board()) for (const s of rij) if (s && s.color === kleur) n++;
    return n;
  }

  materiaal(kleur) {
    let n = 0;
    for (const rij of this.c.board()) for (const s of rij) if (s && s.color === kleur) n += WAARDE[s.type];
    return n;
  }

  koningVeld(kleur) {
    for (const rij of this.c.board()) for (const s of rij) if (s && s.type === 'k' && s.color === kleur) return s.square;
    return null;
  }

  aangevallen(veld, door) { return this.c.isAttacked(veld, door); }

  // Velden die een stuk bereikt of aanvalt (lege velden en vijandelijke stukken).
  bereik(veld) {
    const st = this.stuk(veld);
    if (!st) return [];
    const kopie = new Chess(this.c.fen(), { skipValidation: true });
    if (kopie.turn() !== st.color) {
      const d = kopie.fen().split(' '); d[1] = st.color; d[3] = '-';
      kopie.load(d.join(' '), { skipValidation: true });
    }
    return [...new Set(kopie.moves({ square: veld, verbose: true }).map((m) => m.to))];
  }

  // Bestaat er na deze zet een gedwongen mat in n zetten (n = totaal aantal eigen zetten)?
  gedwongenMat(n) {
    if (!this.echt) return false;
    if (n <= 0) return this.c.isCheckmate();
    const zetten = this.c.moves({ verbose: true });
    for (const z of zetten) {
      this.c.move(z);
      let ok;
      if (this.c.isCheckmate()) ok = true;
      else if (n === 1 || this.c.isGameOver()) ok = false;
      else ok = this.allesLeidtTotMat(n - 1);
      this.c.undo();
      if (ok) return true;
    }
    return false;
  }

  // Na een eigen zet: leidt elk antwoord van de tegenstander tot mat in n?
  allesLeidtTotMat(n) {
    if (this.c.isCheckmate()) return true;
    const antw = this.c.moves({ verbose: true });
    if (!antw.length) return false; // pat
    for (const a of antw) {
      this.c.move(a);
      const ok = this.gedwongenMat(n);
      this.c.undo();
      if (!ok) return false;
    }
    return true;
  }
}
