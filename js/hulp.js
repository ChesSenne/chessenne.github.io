// ChesSenne: hulp zoals de Stappenmethode die voorschrijft.
// "Zet niet zomaar terug. Laat de foute zet uitvoeren en laat het kind zelf ontdekken wat er misgaat."
// Daarnaast: eerst orienteren (omcirkelen, vluchtvelden aanduiden, het schaak met een rode pijl tonen).
import { Chess } from '../vendor/chess.js';
import { besteZetten } from './analyse.js';

const NAAM = { p: 'pion', n: 'paard', b: 'loper', r: 'toren', q: 'dame', k: 'koning' };
const WAARDE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const lid = (t) => (t === 'n' ? 'het' : 'de');
export const stukNaam = (t) => `${lid(t)} ${NAAM[t]}`;

function laadVrij(fen) {
  const c = new Chess();
  try { c.load(fen, { skipValidation: true }); } catch { return null; }
  return c;
}

function koningVan(c, kleur) {
  for (const r of c.board()) for (const v of r) if (v && v.type === 'k' && v.color === kleur) return v.square;
  return null;
}

// Velden waar de koning van de partij aan zet nu nog heen kan.
export function vluchtvelden(fen) {
  const c = laadVrij(fen); if (!c) return [];
  const k = koningVan(c, c.turn()); if (!k) return [];
  return [...new Set(c.moves({ square: k, verbose: true }).map((z) => z.to))];
}

// Velden van de koning van de partij die NIET aan zet is (voor mat-oefeningen: waar kan hij straks heen?)
export function vluchtveldenTegenstander(fen) {
  const d = fen.split(' ');
  d[1] = d[1] === 'w' ? 'b' : 'w'; d[3] = '-';
  return vluchtvelden(d.join(' '));
}

// Stukken die schaak geven aan de koning van de partij aan zet.
export function schaakgevers(fen) {
  const c = laadVrij(fen); if (!c) return [];
  const k = koningVan(c, c.turn()); if (!k) return [];
  try { return c.attackers(k, c.turn() === 'w' ? 'b' : 'w'); } catch { return []; }
}

// Stukken van 'kleur' die aangevallen staan en niet (genoeg) gedekt zijn.
export function inGevaar(fen, kleur) {
  const c = laadVrij(fen); if (!c) return [];
  const tegen = kleur === 'w' ? 'b' : 'w';
  const uit = [];
  for (const r of c.board()) for (const v of r) {
    if (!v || v.color !== kleur || v.type === 'k') continue;
    let aanvallers = [], verdedigers = [];
    try { aanvallers = c.attackers(v.square, tegen); verdedigers = c.attackers(v.square, kleur); } catch { continue; }
    if (!aanvallers.length) continue;
    const goedkoopste = Math.min(...aanvallers.map((s) => WAARDE[c.get(s).type]));
    if (!verdedigers.length || goedkoopste < WAARDE[v.type]) uit.push(v.square);
  }
  return uit;
}

// Stukken van de tegenstander die ik nu kan slaan, met daarbij of ze gedekt staan.
export function slaKansen(fen) {
  const c = laadVrij(fen); if (!c) return [];
  const tegen = c.turn() === 'w' ? 'b' : 'w';
  const doelen = [...new Set(c.moves({ verbose: true }).filter((z) => z.captured).map((z) => z.to))];
  return doelen.map((v) => {
    let gedekt = false;
    try { gedekt = c.attackers(v, tegen).length > 0; } catch { /* leeg */ }
    return { veld: v, gedekt };
  });
}

// Het beste antwoord van de tegenstander na een foute zet: mat, een slag, of de koning die ontsnapt.
export function weerlegging(fenNa, eerderMatDoel = false) {
  const c = laadVrij(fenNa); if (!c) return null;
  const zetten = c.moves({ verbose: true });
  if (!zetten.length) return null;
  // 1. Kan de tegenstander zelf mat geven?
  for (const z of zetten) {
    c.move(z);
    const mat = c.isCheckmate();
    c.undo();
    if (mat) return { zet: z, soort: 'mat', tekst: `Dan zet de tegenstander jou mat met ${stukNaam(z.piece)}!` };
  }
  // 2. Bij een mat-oefening: toon hoe de koning ontsnapt of hoe het schaak wordt opgeheven.
  if (eerderMatDoel) {
    const k = zetten.find((z) => z.piece === 'k');
    if (k) return { zet: k, soort: 'vlucht', tekst: `De koning ontsnapt naar ${k.to}. Welk veld moest je nog afpakken?` };
    const sla = zetten.find((z) => z.captured);
    if (sla) return { zet: sla, soort: 'slaan', tekst: `Het stuk dat schaak geeft, wordt geslagen. Was het wel gedekt?` };
    return { zet: zetten[0], soort: 'tussen', tekst: 'Er kan een stuk tussen gezet worden. Kijk naar alle manieren om schaak op te heffen.' };
  }
  // 3. Wint de tegenstander iets?
  const b = besteZetten({ c: new Chess(fenNa) });
  const winst = b.beste.find((x) => x.slaat) && b.max >= 2;
  if (winst) {
    const x = b.beste.find((y) => y.slaat);
    const z = zetten.find((y) => y.from === x.van && y.to === x.naar);
    if (z) {
      const wat = c.get(z.to);
      return { zet: z, soort: 'slag', tekst: `Kijk: nu slaat de tegenstander ${stukNaam(wat ? wat.type : z.captured)} op ${z.to}.` };
    }
  }
  return null;
}

// Stapsgewijze hulpvragen per soort opdracht (uit Fout/Hulp van de werkboekbladen).
export const VRAGEN = {
  mat: ['Naar welke velden kan de koning nog?', 'Kan je stuk geslagen worden als het schaak geeft?', 'Kan er iets tussen gezet worden?'],
  schaakop: ['Welk stuk geeft schaak?', 'Kan je het slaan, er iets tussen zetten of weggaan?', 'Welke manier kost het minst?'],
  slaan: ['Welke stukken van de tegenstander kan je slaan?', 'Staat dat stuk gedekt?', 'Wat kan de tegenstander terugdoen?'],
  verdedigen: ['Welk stuk van jou staat aangevallen?', 'Weggaan, dekken, slaan of ertussen?', 'Staat je stuk daarna echt veilig?'],
  aanval: ['Welke stukken kan je aanvallen?', 'Kan je eigen stuk daar geslagen worden?', 'Is het aangevallen stuk ongedekt?'],
  schaak: ['Welke stukken kunnen de koning aanvallen?', 'Staat je stuk daarna veilig?'],
};

export function koningVeld(fen, kleur) {
  const c = laadVrij(fen); if (!c) return null;
  return koningVan(c, kleur || c.turn());
}
