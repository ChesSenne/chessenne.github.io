// ChesSenne: spelvormen uit de handleiding als minispellen tegen de computer.
import { Chess } from '../vendor/chess.js';
import { Bord } from './bord.js';
import { Spel } from './regels.js';
import { besteZetten } from './analyse.js';
import { kiesVerdediging } from './tegenstander.js';
import { registreerMini, spel as spelData } from './voortgang.js';
import { initAlgemeen } from './algemeen.js';
import { geluid, confetti } from './feest.js';

const $ = (s) => document.querySelector(s);
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
initAlgemeen();

const q = new URLSearchParams(location.search);
const IK = 'w', HIJ = 'b';
let def, spel, bord, klaar = false, zetten = 0, punten = 0, winnaar = null;
let heuvel = null; // eigen toestand voor Koningsheuvel
let bingo = null, jacht = null; // Veldenbingo en Koningsjacht

const POSE = { wijst: 'assets/spel/storm-wijst.webp', denkt: 'assets/spel/storm-denkt.webp', juicht: 'assets/spel/storm-juicht.webp', troost: 'assets/spel/storm-troost.webp' };
function zeg(t, pose = 'wijst') {
  $('#zegt').textContent = t; $('#stormBeeld').src = POSE[pose];
  $('#zegt').classList.remove('pop'); void $('#zegt').offsetWidth; $('#zegt').classList.add('pop');
}

const tel = (kleur, type) => spel.bord().flat().filter((v) => v && v.color === kleur && v.type === type).length;
const toegestaan = (z) => def.soort !== 'vraatzucht' || (z.piece === 'n' && z.captured !== 'n');
const legaal = () => spel.alleZetten().filter(toegestaan);

// ---------- start ----------
async function start() {
  let lijst = [];
  try { lijst = (await (await fetch('content/spellen.json')).json()).spellen; } catch { /* leeg */ }
  def = lijst.find((s) => s.id === q.get('id')) || lijst[0];
  if (!def) { zeg('Dit spel bestaat niet.'); return; }
  document.title = `${def.titel} | ChesSenne`;
  $('#titel').textContent = def.titel;
  $('#spelLes').textContent = def.les;
  $('#spelLes').href = `missie.html?m=${encodeURIComponent(def.lesPad)}`;
  $('#regels').textContent = def.uitleg;
  if (['bingo', 'koningsjacht'].includes(def.soort)) $('.spelerbalk .balktekst strong').textContent = 'Jouw stand';
  $('#sterRegel').textContent = def.sterren;
  const rec = (spelData().mini || {})[def.id];
  $('#record').textContent = rec && rec.sterren ? '★'.repeat(rec.sterren) + '☆'.repeat(3 - rec.sterren) : 'nog geen';
  bord = new Bord($('#bord'), { orientatie: 'w' });
  bord.toonStippen = true;
  bord.kleurAanZet = IK;
  if (def.zonderCoordinaten) bord.svg.classList.add('zonder-coord');
  bord.opZet = opZet;
  bord.geefZetten = (v) => {
    if (klaar) return [];
    if (heuvel) return heuvelZetten('w').filter(() => v === heuvel.w);
    return spel.beurt() === IK ? legaal().filter((z) => z.from === v).map((z) => z.to) : [];
  };
  $('#opnieuw').addEventListener('click', nieuw);
  $('#nogEens').addEventListener('click', nieuw);
  $('#tipKnop').addEventListener('click', () => zeg(def.tip, 'wijst'));
  nieuw();
  if (q.get('test') === '1') window.__mini = { get spel() { return spel; }, get heuvel() { return heuvel; }, get bingo() { return bingo; }, get jacht() { return jacht; }, bingoKlik: (v) => bingoKlik(v), jachtKlik: (v) => jachtKlik(v), opZet, get klaar() { return klaar; }, get punten() { return punten; }, einde };
}

function nieuw() {
  klaar = false; zetten = 0; punten = 0; winnaar = null; heuvel = null; bingo = null; jacht = null;
  $('#einde').hidden = true;
  $('#voorraad').hidden = true;
  if (def.soort === 'bingo') return nieuwBingo();
  if (def.soort === 'koningsjacht') return nieuwJacht();
  if (def.soort === 'heuvel') {
    const k = def.fen.split(' ')[0];
    heuvel = { w: 'g1', b: 'g8', munten: new Set(def.munten), score: { w: 0, b: 0 } };
    void k;
  } else spel = new Spel(def.fen);
  bord.modus = 'zet';
  teken();
  zeg(def.uitleg, 'wijst');
}

function teken() {
  bord.wisMarkeringen();
  if (heuvel) {
    const c = new Chess(); c.clear();
    c.put({ type: 'k', color: 'w' }, heuvel.w); c.put({ type: 'k', color: 'b' }, heuvel.b);
    bord.zetStelling(c.board());
    bord.markeer([...heuvel.munten], 'oranje');
  } else bord.zetStelling(spel.bord());
  tellers();
}

function tellers() {
  if (bingo) { $('#stand').textContent = `Storm roept: ${bingo.roep}   Nog ${bingo.stukken.size} stukken   Fouten: ${bingo.fouten}`; return; }
  if (jacht) { $('#stand').textContent = `Stukken gebruikt: ${jacht.gebruikt}`; return; }
  let t = `Zetten: ${zetten}`;
  if (def.soort === 'promotie') t = `Punten: ${punten}   Pionnen over: ${tel('w', 'p')}`;
  if (def.soort === 'vraatzucht') t = `Jij moet nog ${tel('b', 'p')} pionnen eten. Het zwarte paard nog ${tel('w', 'p')}.`;
  if (def.soort === 'pionnen') t = `Jouw pionnen: ${tel('w', 'p')}   Zijn pionnen: ${tel('b', 'p')}`;
  if (heuvel) t = `Jouw munten: ${heuvel.score.w}   Zijn munten: ${heuvel.score.b}   Nog op het bord: ${heuvel.munten.size}`;
  if (def.maxZetten) t += `   (max ${def.maxZetten})`;
  $('#stand').textContent = t;
}

// ---------- jouw zet ----------
async function opZet(van, naar) {
  if (klaar) return;
  if (heuvel) return heuvelZet(van, naar);
  if (spel.beurt() !== IK) return;
  const z = legaal().find((x) => x.from === van && x.to === naar);
  if (!z) {
    bord.flits(naar, 'rood');
    zeg(def.soort === 'vraatzucht' ? 'Alleen je paard mag bewegen, en paarden slaan elkaar niet.' : 'Die zet kan niet. Probeer een andere.', 'denkt');
    return;
  }
  const gedaan = spel.doe({ from: z.from, to: z.to, promotion: z.promotion ? 'q' : undefined });
  if (!bord.sleepZet) await bord.animeer(gedaan.from, gedaan.to, 240);
  bord.sleepZet = false;
  zetten++;
  geluid(gedaan.captured ? 'goed' : 'zet');
  naZet(gedaan, IK);
  teken();
  if (einde()) return;
  await computer();
}

function naZet(z, wie) {
  if (!z.promotion) return;
  if (def.soort === 'promotie' && wie === IK) {
    spel.verwijder(z.to); punten++;
    zeg(`Promotie! Dat is punt ${punten}.`, 'juicht'); geluid('goed');
  }
  if (def.soort === 'pionnen') winnaar = wie;
}

// Wie aan zet is maar niets kan, slaat een beurt over (of verliest bij Pionnenoorlog).
function geenZet() {
  if (legaal().length) return false;
  if (def.soort === 'pionnen') { winnaar = spel.beurt() === IK ? HIJ : IK; return true; }
  if (def.soort === 'promotie') {
    const ander = spel.beurt() === IK ? HIJ : IK;
    spel.geefBeurt(ander);
    if (!legaal().length) return true;
    if (ander === IK) zeg('Het paard kan niet meer zetten. Jij speelt nog eens.', 'wijst');
  }
  return false;
}

// ---------- de computer ----------
async function computer() {
  bord.modus = 'geen';
  $('#denkt').hidden = false;
  await wacht(550);
  $('#denkt').hidden = true;
  if (geenZet()) { einde(true); return; }
  if (spel.beurt() !== HIJ) { bord.modus = 'zet'; return; }
  const z = kiesComputerZet();
  if (!z) { einde(true); return; }
  const gedaan = spel.doe({ from: z.from, to: z.to, promotion: z.promotion ? 'q' : undefined });
  await bord.animeer(gedaan.from, gedaan.to, 300);
  geluid('zet');
  naZet(gedaan, HIJ);
  teken();
  bord.pijlen([[gedaan.from, gedaan.to, 'blauw']]);
  setTimeout(() => bord.wisPijlen(), 900);
  if (einde()) return;
  if (gedaan.captured && def.soort !== 'vraatzucht') zeg('Oei, dat stuk was niet gedekt. Kijk na elke zet wat hij aanvalt.', 'troost');
  if (geenZet()) { if (einde(true)) return; return computer(); }
  bord.modus = 'zet';
}

function kiesComputerZet() {
  const lijst = legaal();
  if (!lijst.length) return null;
  if (def.soort === 'vraatzucht') return paardVraat(lijst);
  if (def.soort === 'vang') return paardVlucht(lijst);
  if (def.soort === 'mat') return kiesVerdediging(spel);
  if (def.soort === 'promotie') return paardJacht(lijst);
  if (Math.random() < 0.15) return lijst[Math.floor(Math.random() * lijst.length)];
  const b = besteZetten(spel);
  const beste = b.beste.length ? b.beste : b.scores;
  const k = beste[Math.floor(Math.random() * beste.length)];
  return lijst.find((z) => z.from === k.van && z.to === k.naar) || lijst[0];
}

// Paardafstand tussen twee velden (aantal sprongen), op een leeg bord.
function paardAfstand(a, b) {
  const xy = (v) => [v.charCodeAt(0) - 97, +v[1] - 1];
  const [sx, sy] = xy(a), [dx, dy] = xy(b);
  const gezien = new Set([sx + ',' + sy]); let rand = [[sx, sy]], n = 0;
  while (rand.length && n < 8) {
    if (rand.some(([x, y]) => x === dx && y === dy)) return n;
    const volg = [];
    for (const [x, y] of rand) for (const [i, j] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) {
      const nx = x + i, ny = y + j, s = nx + ',' + ny;
      if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8 && !gezien.has(s)) { gezien.add(s); volg.push([nx, ny]); }
    }
    rand = volg; n++;
  }
  return 9;
}

function paardVraat(lijst) {
  const doelen = spel.bord().flat().filter((v) => v && v.color === IK && v.type === 'p').map((v) => v.square);
  const score = (z) => (z.captured ? -10 : 0) + Math.min(...doelen.filter((d) => d !== z.to).map((d) => paardAfstand(z.to, d)), 9) + Math.random() * 0.6;
  const gesorteerd = [...lijst].sort((a, b) => score(a) - score(b));
  return Math.random() < 0.25 && gesorteerd[1] ? gesorteerd[1] : gesorteerd[0];
}

// Het paard in het Promotiespel: blokkeer en sla de verste pionnen, maar ga nooit op een veld staan dat een pion aanvalt.
function paardJacht(lijst) {
  const pionnen = spel.bord().flat().filter((v) => v && v.color === IK && v.type === 'p').map((v) => v.square);
  const rij = (v) => +v[1];
  const doorPionGeslagen = (v) => pionnen.some((p) => rij(v) === rij(p) + 1 && Math.abs(v.charCodeAt(0) - p.charCodeAt(0)) === 1);
  let beste = null, besteScore = -Infinity;
  for (const z of lijst) {
    let sc = Math.random() * 0.7;
    if (z.captured) sc += 6 + rij(z.to);
    if (doorPionGeslagen(z.to) && !(z.captured && rij(z.to) >= 7)) sc -= 60;
    for (const p of pionnen) {
      if (p === z.to) continue;
      const voor = p[0] + (rij(p) + 1);
      if (voor === z.to) sc += rij(p) * 1.2; // ervoor gaan staan: de pion zit vast
      if (paardAfstand(z.to, p) === 1) sc += rij(p) * 0.8; // de pion aanvallen
    }
    if (sc > besteScore) { besteScore = sc; beste = z; }
  }
  return beste;
}

function paardVlucht(lijst) {
  // Soms kiest het paard gewoon een veilig veld: zo blijft het vangbaar voor kinderen.
  const veilig = lijst.filter((z) => { spel.doe(z); const a = spel.aangevallen(z.to, IK); spel.terug(); return !a; });
  if (veilig.length && Math.random() < 0.3) return veilig[Math.floor(Math.random() * veilig.length)];
  let beste = null, besteScore = -Infinity;
  for (const z of lijst) {
    let s = Math.random() * 0.8;
    spel.doe(z);
    if (z.captured === 'q') s += 1000;
    if (spel.aangevallen(z.to, IK)) s -= 100;
    // veilige vervolgsprongen tellen: in het midden heeft het paard meer ruimte
    const kopie = new Chess(spel.fen(), { skipValidation: true });
    const d = kopie.fen().split(' '); d[1] = HIJ; kopie.load(d.join(' '), { skipValidation: true });
    s += kopie.moves({ square: z.to, verbose: true }).filter((v) => !spel.aangevallen(v.to, IK)).length * 2;
    spel.terug();
    if (s > besteScore) { besteScore = s; beste = z; }
  }
  return beste;
}

// ---------- Koningsheuvel ----------
const buren = (v) => {
  const x = v.charCodeAt(0) - 97, y = +v[1] - 1, uit = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    if (!i && !j) continue;
    const nx = x + i, ny = y + j;
    if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) uit.push(String.fromCharCode(97 + nx) + (ny + 1));
  }
  return uit;
};
const afstand = (a, b) => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(+a[1] - +b[1]));
function heuvelZetten(kleur) {
  const ik = heuvel[kleur], hij = heuvel[kleur === 'w' ? 'b' : 'w'];
  return buren(ik).filter((v) => afstand(v, hij) >= 2);
}
async function heuvelZet(van, naar) {
  if (van !== heuvel.w) return;
  if (!heuvelZetten('w').includes(naar)) {
    bord.flits(naar, 'rood');
    zeg(afstand(naar, heuvel.b) < 2 ? 'Twee koningen mogen nooit naast elkaar staan!' : 'Een koning zet maar één stapje.', 'denkt');
    return;
  }
  await stap('w', naar);
  if (einde()) return;
  bord.modus = 'geen';
  await wacht(500);
  const opties = heuvelZetten('b');
  if (opties.length) {
    const munten = [...heuvel.munten];
    const score = (v) => (heuvel.munten.has(v) ? -10 : 0) + (munten.length ? Math.min(...munten.filter((m) => m !== v).map((m) => afstand(v, m)), 9) : 0) + Math.random() * 1.2 - (afstand(v, heuvel.w) === 2 ? 0.8 : 0);
    const kies = opties.sort((a, b) => score(a) - score(b))[Math.random() < 0.2 && opties[1] ? 1 : 0];
    await stap('b', kies);
  }
  if (einde()) return;
  bord.modus = 'zet';
}
async function stap(kleur, naar) {
  const van = heuvel[kleur];
  heuvel[kleur] = naar;
  if (heuvel.munten.delete(naar)) { heuvel.score[kleur]++; geluid(kleur === 'w' ? 'goed' : 'zet'); }
  else geluid('zet');
  zetten += kleur === 'w' ? 1 : 0;
  teken();
  if (kleur === 'b') { bord.pijlen([[van, naar, 'blauw']]); setTimeout(() => bord.wisPijlen(), 800); }
}

// ---------- Veldenbingo (les 1) ----------
const ALLE = [...'abcdefgh'].flatMap((l) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => l + n));
function tekenVrij(stukken) {
  const c = new Chess(); c.clear();
  for (const [v, st] of stukken) c.put(st, v);
  bord.zetStelling(c.board());
}
function nieuwBingo() {
  const velden = [...ALLE].sort(() => Math.random() - 0.5).slice(0, def.aantal || 8);
  const soorten = ['q', 'r', 'b', 'n', 'p'];
  bingo = { stukken: new Map(), fouten: 0, roep: '' };
  for (const v of velden) {
    const t = soorten[Math.floor(Math.random() * soorten.length)];
    bingo.stukken.set(v, { type: t === 'p' && /[18]/.test(v[1]) ? 'n' : t, color: Math.random() < 0.5 ? 'w' : 'b' });
  }
  bord.modus = 'klik';
  bord.opKlik = bingoKlik;
  roepVeld();
  tekenVrij(bingo.stukken);
  tellers();
}
function roepVeld() {
  // Zoals de veilige vorm uit de handleiding: velden met een stuk afgewisseld met lege velden.
  const met = [...bingo.stukken.keys()];
  const zonder = ALLE.filter((v) => !bingo.stukken.has(v) && v !== bingo.roep);
  bingo.roep = (Math.random() < 0.65 || !zonder.length) ? met[Math.floor(Math.random() * met.length)] : zonder[Math.floor(Math.random() * zonder.length)];
  zeg(`Zoek het veld ${bingo.roep}.`, 'wijst');
}
function bingoKlik(v) {
  if (klaar || !bingo) return;
  if (v !== bingo.roep) {
    bingo.fouten++;
    bord.flits(v, 'rood'); geluid('fout');
    zeg(`Bijna! Dat is ${v}. Zoek ${bingo.roep}: eerst de letter ${bingo.roep[0]}, dan het cijfer ${bingo.roep[1]}.`, 'denkt');
    tellers(); return;
  }
  bord.flits(v, 'groen');
  if (bingo.stukken.delete(v)) { geluid('goed'); tekenVrij(bingo.stukken); }
  else geluid('zet');
  if (einde()) return;
  const was = v;
  roepVeld();
  if (!bingo.stukken.has(was)) zeg(`Juist, ${was}! Nu: zoek ${bingo.roep}.`, 'juicht');
  tellers();
}

// ---------- Koningsjacht (les 6 en 8) ----------
const NAAM = { q: 'Dame', r: 'Toren', b: 'Loper', n: 'Paard', p: 'Pion' };
function nieuwJacht() {
  const c = new Chess(); c.clear();
  c.put({ type: 'k', color: 'b' }, ['d4', 'e4', 'd5', 'e5'][Math.floor(Math.random() * 4)]);
  jacht = { c, voorraad: { ...def.voorraad }, gekozen: null, gebruikt: 0, mat: false, vast: false };
  bord.modus = 'klik';
  bord.opKlik = jachtKlik;
  bouwVoorraad();
  bord.zetStelling(c.board());
  tellers();
}
function beurt(kleur) {
  const d = jacht.c.fen().split(' '); d[1] = kleur; d[2] = '-'; d[3] = '-';
  jacht.c.load(d.join(' '), { skipValidation: true });
}
function koningVeld() { return jacht.c.board().flat().find((v) => v && v.type === 'k').square; }
function bouwVoorraad() {
  const vak = $('#voorraad'); vak.hidden = false; vak.replaceChildren();
  for (const [t, n] of Object.entries(jacht.voorraad)) {
    const k = document.createElement('button');
    k.type = 'button'; k.className = 'voorraadknop'; k.disabled = n <= 0 || klaar;
    k.setAttribute('aria-pressed', String(jacht.gekozen === t));
    const img = document.createElement('img'); img.src = `assets/stukken/w${t.toUpperCase()}.svg`; img.alt = '';
    const sp = document.createElement('span'); sp.textContent = `${NAAM[t]} x${n}`;
    k.append(img, sp);
    k.addEventListener('click', () => { jacht.gekozen = t; bouwVoorraad(); zeg(`Waar zet je ${t === 'n' ? 'het paard' : 'de ' + NAAM[t].toLowerCase()} zodat het schaak geeft?`, 'wijst'); });
    vak.appendChild(k);
  }
}
function kanNogSchaak() {
  const k = koningVeld();
  for (const [t, n] of Object.entries(jacht.voorraad)) {
    if (n <= 0) continue;
    for (const v of ALLE) {
      if (jacht.c.get(v) || (t === 'p' && /[18]/.test(v[1]))) continue;
      jacht.c.put({ type: t, color: 'w' }, v);
      const ok = jacht.c.isAttacked(k, 'w');
      jacht.c.remove(v);
      if (ok) return true;
    }
  }
  return false;
}
async function jachtKlik(v) {
  if (klaar || !jacht) return;
  const t = jacht.gekozen;
  if (!t || jacht.voorraad[t] <= 0) { zeg('Kies eerst een stuk hieronder.', 'denkt'); return; }
  if (jacht.c.get(v)) { bord.flits(v, 'rood'); zeg('Daar staat al iets. Kies een leeg veld.', 'denkt'); return; }
  if (t === 'p' && /[18]/.test(v[1])) { bord.flits(v, 'rood'); zeg('Een pion kan niet op de eerste of laatste rij staan.', 'denkt'); return; }
  jacht.c.put({ type: t, color: 'w' }, v);
  if (!jacht.c.isAttacked(koningVeld(), 'w')) {
    jacht.c.remove(v); bord.flits(v, 'rood'); geluid('fout');
    zeg('Dat is nog geen schaak. Valt dit stuk de koning aan?', 'denkt'); return;
  }
  jacht.voorraad[t]--; jacht.gebruikt++; geluid('zet');
  bord.zetStelling(jacht.c.board());
  bord.modus = 'geen';
  beurt('b');
  const opties = jacht.c.moves({ verbose: true });
  if (!opties.length) { jacht.mat = true; bouwVoorraad(); tellers(); einde(); return; }
  zeg('Schaak! De koning moet weg of slaan.', 'juicht');
  await wacht(650);
  // De koning slaat een ongedekt stuk, of zoekt het veld met de meeste vrijheid.
  let beste = null, besteScore = -Infinity;
  for (const z of opties) {
    const t = new Chess(jacht.c.fen(), { skipValidation: true });
    t.move({ from: z.from, to: z.to });
    const d = t.fen().split(' '); d[1] = 'b';
    t.load(d.join(' '), { skipValidation: true });
    const vrij = t.moves().length;
    const midden = 3.5 - Math.max(Math.abs(z.to.charCodeAt(0) - 100.5), Math.abs(+z.to[1] - 4.5));
    const sc = (z.captured ? 20 : 0) + vrij * 2 + midden + Math.random();
    if (sc > besteScore) { besteScore = sc; beste = z; }
  }
  const van = koningVeld();
  jacht.c.move({ from: beste.from, to: beste.to });
  await bord.animeer(van, beste.to, 280);
  bord.zetStelling(jacht.c.board());
  if (beste.captured) { geluid('fout'); zeg(`Oei, de koning sloeg je ${NAAM[beste.captured].toLowerCase()}. Dat stuk stond niet gedekt.`, 'troost'); }
  beurt('w');
  bord.modus = 'klik';
  if (!kanNogSchaak()) jacht.vast = true;
  bouwVoorraad(); tellers();
  einde();
}

// ---------- einde en sterren ----------
function einde(vast = false) {
  let uit = null; // { gewonnen, sterren, tekst }
  const s = def.soort;
  if (bingo) {
    if (!bingo.stukken.size) { const f = bingo.fouten; uit = { gewonnen: true, sterren: f === 0 ? 3 : f <= 2 ? 2 : 1, tekst: `Bingo! Alle stukken weg met ${f} ${f === 1 ? 'fout' : 'fouten'}.` }; }
  } else if (jacht) {
    if (jacht.mat) { const g = jacht.gebruikt; uit = { gewonnen: true, sterren: g <= 4 ? 3 : g <= 6 ? 2 : 1, tekst: `Mat met ${g} stukken!` }; }
    else if (jacht.vast) uit = { gewonnen: false, sterren: 0, tekst: 'Je kan geen schaak meer geven. De koning ontsnapt.' };
  } else if (heuvel) {
    if (!heuvel.munten.size) {
      const w = heuvel.score.w;
      uit = { gewonnen: w > heuvel.score.b, sterren: w >= 11 ? 3 : w >= 10 ? 2 : w >= 9 ? 1 : 0, tekst: `Jij ${w} munten, de computer ${heuvel.score.b}.` };
    }
  } else if (s === 'vraatzucht') {
    const mijnDoel = tel('b', 'p'), zijnDoel = tel('w', 'p');
    if (!mijnDoel) uit = { gewonnen: true, sterren: zijnDoel >= 5 ? 3 : zijnDoel >= 3 ? 2 : 1, tekst: `Alles op! Het zwarte paard had nog ${zijnDoel} pionnen te gaan.` };
    else if (!zijnDoel) uit = { gewonnen: false, sterren: 0, tekst: 'Het zwarte paard was je net voor.' };
  } else if (s === 'vang') {
    if (!tel('b', 'n')) uit = { gewonnen: true, sterren: zetten <= 10 ? 3 : zetten <= 16 ? 2 : 1, tekst: `Gevangen in ${zetten} zetten!` };
    else if (!tel('w', 'q')) uit = { gewonnen: false, sterren: 0, tekst: 'Oei, het paard sloeg je dame.' };
    else if (zetten >= def.maxZetten) uit = { gewonnen: false, sterren: 0, tekst: `Na ${def.maxZetten} zetten liep het paard nog vrij rond.` };
  } else if (s === 'promotie') {
    if (!tel('w', 'p') || vast) uit = { gewonnen: punten >= 3, sterren: punten >= 7 ? 3 : punten >= 5 ? 2 : punten >= 3 ? 1 : 0, tekst: `Je haalde ${punten} ${punten === 1 ? 'pion' : 'pionnen'} naar de overkant.` };
  } else if (s === 'pionnen') {
    if (!winnaar && vast) winnaar = spel.beurt() === IK ? HIJ : IK;
    if (winnaar) {
      const mijn = tel('w', 'p') + (winnaar === IK ? 0 : 0);
      uit = winnaar === IK
        ? { gewonnen: true, sterren: mijn >= 5 ? 3 : mijn >= 3 ? 2 : 1, tekst: 'Jij was eerst aan de overkant!' }
        : { gewonnen: false, sterren: 0, tekst: 'De computer was eerst aan de overkant.' };
    }
  } else if (s === 'mat') {
    if (spel.mat()) uit = { gewonnen: true, sterren: zetten <= 8 ? 3 : zetten <= 12 ? 2 : 1, tekst: `Mat in ${zetten} zetten!` };
    else if (spel.pat()) uit = { gewonnen: false, sterren: 0, tekst: 'Pat! De koning kon niet meer zetten maar stond niet schaak. Dat is remise.' };
    else if (spel.alleZetten().length && tel('w', 'q') + tel('w', 'r') === 0) uit = { gewonnen: false, sterren: 0, tekst: 'Je jagers zijn geslagen.' };
    else if (zetten >= def.maxZetten) uit = { gewonnen: false, sterren: 0, tekst: `Na ${def.maxZetten} zetten stond de koning nog niet mat.` };
  }
  if (!uit) return false;
  klaar = true; bord.modus = 'geen';
  const record = uit.sterren ? registreerMini(def.id, uit.sterren) : (registreerMini(def.id, 0), false);
  $('#eindeTitel').textContent = uit.gewonnen ? 'Gewonnen!' : 'Nog eens proberen?';
  $('#eindeTekst').textContent = uit.tekst + (record ? ' Nieuw record!' : '');
  $('#eindeSterren').textContent = '★'.repeat(uit.sterren) + '☆'.repeat(3 - uit.sterren);
  $('#einde').hidden = false;
  const rec = (spelData().mini || {})[def.id];
  $('#record').textContent = rec && rec.sterren ? '★'.repeat(rec.sterren) + '☆'.repeat(3 - rec.sterren) : 'nog geen';
  if (uit.gewonnen) { geluid('klaar'); if (uit.sterren === 3) confetti(); zeg(uit.tekst, 'juicht'); }
  else zeg(`${uit.tekst} ${def.tip}`, 'troost');
  return true;
}

start();
