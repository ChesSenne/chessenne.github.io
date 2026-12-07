// ChesSenne: het missiescherm. Speelt elke opdracht uit een missie-JSON af.
import { kiesPromotie } from './promotie.js';
import { Bord } from './bord.js';
import { Spel } from './regels.js';
import { kiesVerdediging, kiesAntwoordInMatOefening } from './tegenstander.js';
import * as V from './voortgang.js';
import { laadStorm, zeg, zin } from './storm.js';
import { geluid, confetti } from './feest.js';
import { initAlgemeen, toast, BADGES, wisselVolledigScherm } from './algemeen.js';
import { volgendeExtra, valtAan, staatVeilig } from './generatoren.js';
import { besteZetten } from './analyse.js';
import { weerlegging, vluchtveldenTegenstander, schaakgevers, inGevaar, slaKansen, koningVeld, VRAGEN } from './hulp.js';

const $ = (s) => document.querySelector(s);
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
const LEREN = ['uitleg', 'samen'];
const BLOKNAAM = { uitleg: 'Uitleg', samen: 'Samen doen', oefenen: 'Zelf oefenen', mix: 'Mix', bonus: 'Bonus' };
const STUKNAAM = { p: 'pion', n: 'paard', b: 'loper', r: 'toren', q: 'dame', k: 'koning' };

let missie, items = [], huidig = 0, bord = null, orientatie = null, spel = null;
let st = null; // toestand van de huidige opdracht
let extraModus = false, extraNiveau = 1, extraReeks = 0; const extraGezien = new Set();
let dagModus = false, dagLijst = [], dagDatum = '';
let raceTimer = null;
const STUKLETTER = { P: 'wP', N: 'wN', B: 'wB', R: 'wR', Q: 'wQ', K: 'wK', p: 'bP', n: 'bN', b: 'bB', r: 'bR', q: 'bQ', k: 'bK' };

// ---------- opstart ----------
async function start() {
  initAlgemeen();
  await laadStorm();
  if (new URLSearchParams(location.search).get('dag') === '1') return startDag();
  const pad = new URLSearchParams(location.search).get('m') || 'level1/m01-bord';
  if (!/^level[1-3]\/[a-z0-9-]+$/.test(pad)) { $('#opdracht').textContent = 'Deze missie bestaat niet.'; return; }
  try {
    missie = await (await fetch(`content/${pad}.json`)).json();
  } catch {
    $('#opdracht').textContent = 'Deze missie kon niet geladen worden.'; return;
  }
  document.title = `${missie.titel} | ChesSenne`;
  const WERELD = { 1: 'Het Pionnenkamp', 2: 'De Ridderburcht', 3: 'De Koningstoren' };
  $('#wereldNaam').textContent = WERELD[missie.level] || '';
  $('#missieTitel').textContent = missie.titel;
  items = [];
  // Binnen oefenen, mix en bonus oplopend in moeilijkheid (niveau 1, 2, 3), zonder de volgorde binnen een niveau te verliezen.
  for (const blok of missie.blokken) {
    const lijst = blok.items.map((it, i) => ({ ...it, blok: blok.soort, _i: i }));
    if (!LEREN.includes(blok.soort)) lijst.sort((a, b) => (a.niveau || 1) - (b.niveau || 1) || a._i - b._i);
    items.push(...lijst);
  }
  const knopExtra = $('#extraKnop');
  if (missie.extra) {
    knopExtra.hidden = false;
    knopExtra.href = `missie.html?m=${encodeURIComponent(pad)}&extra=1`;
  }
  if (missie.extra && new URLSearchParams(location.search).get('extra') === '1') return startExtra();
  bouwBlokken();
  bouwPunten();
  koppelKnoppen();
  bouwSpiekbriefje();
  toonOverslaanMeter();
  const m = V.missie(missie.id);
  const eersteOpen = items.findIndex((it) => !m.gedaan[it.id]);
  toonXp();
  const naam = V.instelling('naam');
  zeg($('#ballon'), 'start', naam ? `Hoi ${naam}! ${zin('start')}` : undefined);
  open(eersteOpen === -1 ? 0 : eersteOpen);
}

// ---------- extra oefenen: onbeperkt, door elkaar, met stijgend niveau ----------
function startExtra() {
  extraModus = true;
  koppelKnoppen();
  $('#blokken').innerHTML = '';
  const s = document.createElement('span'); s.className = 'blok-chip actief';
  const b = document.createElement('b'); b.textContent = '+';
  const t = document.createElement('span'); t.id = 'extraTeller'; t.textContent = 'Extra oefenen';
  s.append(b, t); $('#blokken').appendChild(s);
  $('#blokken').style.gridTemplateColumns = '1fr';
  $('#punten').hidden = true;
  $('#extraKnop').hidden = true;
  const m = V.missie(missie.id);
  extraNiveau = Math.min(3, 1 + Math.floor(((m.extra && m.extra.opgelost) || 0) / 12));
  toonXp();
  zeg($('#ballon'), 'start', 'Extra oefenen! Hoe meer je oefent, hoe sterker je wordt.');
  items = [];
  nieuweExtra();
}

// ---------- uitdaging van vandaag: 5 oefeningen uit de lessen die je al deed, voor iedereen dezelfde op dezelfde dag ----------
function zaadRandom(zaad) {
  let a = 0; for (const c of zaad) a = (a * 31 + c.charCodeAt(0)) >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

async function startDag() {
  dagModus = true; extraModus = true;
  dagDatum = V.vandaag();
  let index;
  try { index = await (await fetch('content/index.json')).json(); } catch { $('#opdracht').textContent = 'De uitdaging kon niet geladen worden.'; return; }
  const d = V.laad();
  const bronnen = [];
  for (const w of index.werelden) for (const m of w.missies) {
    const mm = d.missies[m.id];
    if (mm && (mm.klaar || mm.vrijgegeven)) { try { const j = await (await fetch(`content/${m.pad}.json`)).json(); if (j.extra) bronnen.push(j); } catch { /* overslaan */ } }
  }
  if (!bronnen.length) { try { bronnen.push(await (await fetch(`content/${index.werelden[0].missies[0].pad}.json`)).json()); } catch { /* niets */ } }
  missie = { id: 'DAG', titel: 'Uitdaging van vandaag', level: 1, blokken: [] };
  $('#missieTitel').textContent = missie.titel;
  $('#wereldNaam').textContent = dagDatum;
  document.title = 'Uitdaging van vandaag | ChesSenne';
  // Math.random tijdelijk vastleggen op de datum: dezelfde dag geeft dezelfde 5 oefeningen
  const echt = Math.random; Math.random = zaadRandom(dagDatum);
  try {
    for (let i = 0; i < 5; i++) {
      const bron = bronnen[Math.floor(Math.random() * bronnen.length)];
      const it = volgendeExtra({ generatoren: bron.extra.generatoren, items: bron.extra.items }, 2, new Set());
      if (it) dagLijst.push({ ...it, id: `DAG-${dagDatum}-${i + 1}`, blok: 'extra' });
    }
  } finally { Math.random = echt; }
  koppelKnoppen();
  $('#blokken').innerHTML = '';
  const chip = document.createElement('span'); chip.className = 'blok-chip actief';
  const b = document.createElement('b'); b.textContent = '5';
  const t = document.createElement('span'); t.id = 'extraTeller'; t.textContent = 'Uitdaging van vandaag';
  chip.append(b, t); $('#blokken').appendChild(chip);
  $('#blokken').style.gridTemplateColumns = '1fr';
  $('#punten').hidden = true;
  $('#extraKnop').hidden = true;
  toonXp();
  zeg($('#ballon'), 'start', 'Vijf oefeningen, elke dag nieuwe. Laat zien wat je kan!');
  items = [];
  nieuweExtra();
}

function nieuweExtra() {
  if (dagModus) {
    if (!dagLijst.length) return eindeDag();
    items.push(dagLijst.shift()); open(items.length - 1); return;
  }
  const it = volgendeExtra(missie.extra, extraNiveau, extraGezien);
  if (!it) return;
  extraGezien.add(it.id);
  items.push({ ...it, blok: 'extra' });
  open(items.length - 1);
}

function eindeDag() {
  const dag = V.dagUitdaging(dagDatum);
  const totaal = Object.values(dag.sterren).reduce((a, b) => a + b, 0);
  confetti(); geluid('klaar');
  zeg($('#ballon'), 'klaar', `Uitdaging voltooid! ${totaal} van de 15 sterren. Morgen staan er nieuwe klaar.`);
  $('#feedback').textContent = 'Klaar voor vandaag. Terug naar de kaart?'; $('#feedback').className = 'feedback goed';
  $('#volgende span').textContent = 'Naar de kaart';
  $('#volgende').onclick = () => { location.href = 'kamp.html'; };
}

function updateExtraTeller() {
  if (dagModus) {
    const dag = V.dagUitdaging(dagDatum);
    $('#extraTeller').textContent = `Uitdaging van vandaag: ${Object.keys(dag.sterren).length} van 5`;
    $('#missieBalk').style.width = `${Object.keys(dag.sterren).length * 20}%`;
    return;
  }
  const m = V.missie(missie.id);
  const e = m.extra || { opgelost: 0 };
  const sterNaam = ['', 'makkelijk', 'gemiddeld', 'moeilijk'][extraNiveau];
  $('#extraTeller').textContent = `Extra oefenen: ${e.opgelost} opgelost, niveau ${sterNaam}`;
  $('#missieBalk').style.width = `${(extraReeks % 10) * 10}%`;
}

function bouwBlokken() {
  const houder = $('#blokken');
  houder.innerHTML = '';
  missie.blokken.forEach((blok, i) => {
    const s = document.createElement('span');
    s.className = 'blok-chip'; s.dataset.soort = blok.soort;
    const n = document.createElement('b'); n.textContent = String(i + 1);
    const t = document.createElement('span'); t.textContent = BLOKNAAM[blok.soort] || blok.soort;
    s.append(n, t);
    houder.appendChild(s);
  });
}

function bouwPunten() {
  if (extraModus) return updateExtraTeller();
  const houder = $('#punten');
  houder.innerHTML = '';
  const m = V.missie(missie.id);
  items.forEach((it, i) => {
    const b = document.createElement('button');
    b.className = 'punt'; b.dataset.blok = it.blok;
    const sterren = m.sterren[it.id] || 0;
    if (m.gedaan[it.id]) b.classList.add(LEREN.includes(it.blok) ? 'gedaan' : `s${sterren}`);
    if (i === huidig) b.classList.add('nu');
    b.setAttribute('aria-label', `Opdracht ${i + 1}`);
    b.addEventListener('click', () => { if (magOpenen(i)) open(i); });
    houder.appendChild(b);
  });
  document.querySelectorAll('.blok-chip').forEach((c) => {
    const vanBlok = items.filter((it) => it.blok === c.dataset.soort);
    c.classList.toggle('klaar', vanBlok.length > 0 && vanBlok.every((it) => m.gedaan[it.id]));
  });
  const klaar = items.filter((it) => m.gedaan[it.id]).length;
  $('#missieBalk').style.width = `${Math.round((klaar / items.length) * 100)}%`;
}

function magOpenen(i) {
  const m = V.missie(missie.id);
  if (m.vrijgegeven || m.meester) return true; // les met de hand als gekend aangeduid: alles vrij te kiezen
  return i <= huidig || items.slice(0, i).every((it) => m.gedaan[it.id] || it.blok === 'bonus');
}

function toonXp() {
  const d = V.laad();
  $('#xp').textContent = d.xp;
  $('#sterTotaal').textContent = V.sterrenVan(missie.id);
}

// ---------- een opdracht openen ----------
function open(i) {
  huidig = i;
  document.querySelectorAll('.herhaal').forEach((e) => e.remove());
  if (raceTimer) { clearInterval(raceTimer); raceTimer = null; }
  const it = items[i];
  const leren = LEREN.includes(it.blok);
  st = { it, leren, fouten: 0, hint: false, oplossing: false, klaar: false, ply: 0, eigenZetten: 0, gekozen: new Set(), begin: performance.now(), zetten: 0, geschiedenis: [] };
  spel = it.fen ? new Spel(it.fen) : null;
  const kleur = spel ? spel.beurt() : 'w';
  st.speler = kleur;
  const gewenst = it.draai ? (kleur === 'w' ? 'b' : 'w') : kleur;
  if (!bord || orientatie !== gewenst) {
    orientatie = gewenst;
    bord = new Bord($('#bord'), { orientatie: gewenst });
    bord.opZet = opZet;
    bord.opKlik = opKlik;
    bord.geefZetten = (v) => (spel ? spel.zettenVan(v).map((z) => z.to) : []);
  }
  bord.toonStippen = it.stippen !== undefined ? it.stippen : leren;
  tekenStelling();
  bord.kleurAanZet = kleur;
  bord.modus = ['velden', 'plaats', 'race'].includes(it.type) ? 'klik' : (['keuze', 'ruil', 'benoem'].includes(it.type) ? 'geen' : 'zet');
  st.tray = it.type === 'plaats' ? [...(it.stukken || [])] : [];
  st.geplaatst = [];

  document.querySelectorAll('.blok-chip').forEach((c) => c.classList.toggle('actief', c.dataset.soort === it.blok));
  $('#itemTitel').textContent = it.titel || BLOKNAAM[it.blok];
  $('#uitleg').textContent = it.uitleg || '';
  $('#uitleg').hidden = !it.uitleg;
  $('#opdracht').textContent = it.opdracht || '';
  $('#feedback').textContent = '';
  $('#feedback').className = 'feedback';
  $('#hintvak').hidden = true;
  bouwExtra();
  zetKnoppen();
  bouwPunten();
}

function tekenStelling() {
  const it = st.it;
  bord.wisMarkeringen(); bord.wisPijlen();
  if (spel) bord.zetStelling(spel.bord()); else bord.zetStelling([]);
  if (it.markeer) for (const [soort, velden] of Object.entries(it.markeer)) bord.markeer(velden, soort);
  if (it.pijlen && !st.klaar) bord.pijlen(it.pijlen);
  if (it.type === 'velden') bord.markeer([...st.gekozen], 'keuze');
}

function bouwExtra() {
  const it = st.it, extra = $('#extra');
  extra.innerHTML = '';
  if (it.type === 'keuze' || it.type === 'ruil') {
    if (it.type === 'ruil') {
      const w = document.createElement('div');
      w.className = 'waardes';
      w.innerHTML = '<span>Pion 1</span><span>Paard 3</span><span>Loper 3</span><span>Toren 5</span><span>Dame 9</span>';
      extra.appendChild(w);
    }
    const rij = document.createElement('div');
    rij.className = 'keuzes';
    it.keuzes.forEach((k, i) => {
      const b = document.createElement('button');
      b.className = 'knop keuze'; b.textContent = k;
      b.addEventListener('click', () => kies(i, b));
      rij.appendChild(b);
    });
    extra.appendChild(rij);
  }
  if (it.type === 'velden') {
    const b = document.createElement('button');
    b.className = 'knop hoofd'; b.id = 'controleer'; b.textContent = 'Controleer';
    b.addEventListener('click', controleerVelden);
    extra.appendChild(b);
  }
  if (it.type === 'benoem') {
    st.letter = ''; st.cijfer = '';
    const toon = document.createElement('div'); toon.className = 'benoemToon'; toon.id = 'benoemToon'; toon.textContent = '_ _';
    const rij1 = document.createElement('div'); rij1.className = 'toetsen';
    const rij2 = document.createElement('div'); rij2.className = 'toetsen';
    'abcdefgh'.split('').forEach((l) => { const b = document.createElement('button'); b.className = 'knop toets'; b.textContent = l; b.addEventListener('click', () => benoemKies(l, null)); rij1.appendChild(b); });
    '12345678'.split('').forEach((c) => { const b = document.createElement('button'); b.className = 'knop toets'; b.textContent = c; b.addEventListener('click', () => benoemKies(null, c)); rij2.appendChild(b); });
    extra.append(toon, rij1, rij2);
  }
  if (it.type === 'plaats') {
    const bak = document.createElement('div'); bak.className = 'bakje'; bak.id = 'bakje';
    extra.appendChild(bak); tekenBakje();
  }
  if (it.type === 'race') {
    const info = document.createElement('div'); info.className = 'race'; info.id = 'race';
    const groot = document.createElement('div'); groot.className = 'raceVeld'; groot.id = 'raceVeld'; groot.textContent = 'Klaar?';
    const stand = document.createElement('div'); stand.className = 'teller'; stand.id = 'raceStand';
    const rec = V.missie(missie.id).record || {};
    stand.textContent = rec[it.id] ? `Je record: ${rec[it.id]}` : 'Nog geen record';
    const b = document.createElement('button'); b.className = 'knop accent'; b.id = 'raceStart'; b.textContent = `Start (${it.duur || 60} seconden)`;
    b.addEventListener('click', startRace);
    info.append(groot, stand, b); extra.appendChild(info);
  }
  if (it.type === 'slaalles' || it.type === 'uitspelen') {
    const t = document.createElement('div');
    t.className = 'teller'; t.id = 'teller';
    extra.appendChild(t);
    updateTeller();
  }
}

function updateTeller() {
  const t = $('#teller'); if (!t) return;
  const max = st.it.maxZetten ? ` van ${st.it.maxZetten}` : '';
  t.textContent = `Zetten: ${st.zetten}${max}`;
}

// ---------- knoppen ----------
function koppelKnoppen() {
  $('#vorige').addEventListener('click', () => { if (huidig > 0) open(huidig - 1); });
  $('#opnieuw').addEventListener('click', () => open(huidig));
  $('#volgende').addEventListener('click', volgende);
  $('#hint').addEventListener('click', toonHint);
  $('#toon').addEventListener('click', toonOplossing);
  $('#terugzet').addEventListener('click', () => { if (!bord.bezig) zetTerug(true); });
  // Sneltoetsen voor laptop en digibord
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === 'enter' && document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); volgende(); }
    else if (k === 'h' && !$('#hint').hidden) toonHint();
    else if (k === 'r') open(huidig);
    else if (k === 'z' && !$('#terugzet').hidden && !$('#terugzet').disabled && !bord.bezig) zetTerug(true);
    else if (k === 'f') wisselVolledigScherm();
  });
}

function zetKnoppen() {
  $('#vorige').disabled = huidig === 0;
  $('#volgende').classList.toggle('klaarvoor', st.klaar);
  $('#volgende').setAttribute('aria-disabled', String(!st.klaar));
  const heeftHint = (st.it.hints && st.it.hints.length) > 0 || heeftVisueleHint(st.it);
  $('#hint').hidden = !heeftHint || st.klaar;
  $('#hint').classList.toggle('licht-op', st.fouten >= 2);
  const kanTonen = st.leren || st.fouten >= 3;
  $('#toon').hidden = !kanTonen || st.klaar;
  $('#toon span').textContent = st.leren ? 'Toon het mij' : 'Toon oplossing';
  const kanTerug = ['uitspelen', 'slaalles'].includes(st.it.type);
  $('#terugzet').hidden = !kanTerug || st.klaar;
  $('#terugzet').disabled = !st.geschiedenis.length;
}

function volgende() {
  if (!st.klaar) {
    $('#feedback').textContent = 'Los eerst deze opdracht op.';
    $('#feedback').className = 'feedback info';
    return;
  }
  if (extraModus) { if (huidig < items.length - 1) open(huidig + 1); else nieuweExtra(); return; }
  if (huidig < items.length - 1) open(huidig + 1);
  else location.href = 'kamp.html';
}

function toonHint() {
  const h = st.it.hints || [];
  const n = st.hintNr || 0;
  st.hintNr = n + 1;
  if (!st.leren) st.hint = true;
  if (n < h.length) {
    $('#hintvak').textContent = h[n];
    $('#hintvak').hidden = false;
    return;
  }
  // Tekst op? Dan een hint op het bord.
  if (visueleHint()) {
    $('#hintvak').textContent = 'Kijk naar het bord: de pijl of het groene veld helpt je op weg.';
    $('#hintvak').hidden = false;
  }
}

// Een hint op het bord: een pijl voor de volgende zet, of een groen veld.
function heeftVisueleHint(it) {
  if (it.type === 'velden') return true;
  if (['zet', 'slaalles', 'mat'].includes(it.type) && it.oplossing && it.oplossing.length) return true;
  if (it.type === 'benoem') return true;
  return false;
}

function visueleHint() {
  const it = st.it;
  if (it.type === 'velden') {
    const juist = juisteVelden().filter((v) => !st.gekozen.has(v));
    if (!juist.length) return false;
    bord.markeer([juist[0]], 'groen'); return true;
  }
  if (it.type === 'benoem') {
    bord.pijlen([[it.veld[0] + '1', it.veld, 'groen']]); return true;
  }
  if (it.type === 'slaalles' && spel) {
    // liefst een slagzet; anders de volgende zet uit de oplossing
    const slag = spel.alleZetten().find((z) => z.captured);
    const z = slag || null;
    if (z) { bord.pijlen([[z.from, z.to, 'groen']]); return true; }
    const u = it.oplossing[Math.min(st.zetten, it.oplossing.length - 1)];
    bord.pijlen([[u.slice(0, 2), u.slice(2, 4), 'groen']]); return true;
  }
  if (it.doel === 'veiligaanval') { const u = it.oplossing[0]; bord.markeer([u.slice(2, 4)], 'groen'); return true; }
  const u = it.type === 'mat' ? it.oplossing[st.eigenZetten * 2] : it.oplossing[it.doel === 'exact' ? st.ply : 0];
  if (!u) return false;
  bord.pijlen([[u.slice(0, 2), u.slice(2, 4), 'groen']]); return true;
}

// ---------- feedback ----------
function fout(veld, tekst) {
  st.fouten++;
  if (veld) bord.flits(veld, 'rood');
  geluid('fout');
  $('#feedback').textContent = tekst || zinFout();
  $('#feedback').className = 'feedback fout';
  if (st.fouten === 2 && st.it.hints && st.it.hints.length) zeg($('#ballon'), 'hint');
  else zeg($('#ballon'), 'fout');
  if (st.fouten === 1) orienteer();
  else if (st.fouten === 2) stelHulpvraag();
  zetKnoppen();
}

// ---------- hulp volgens de methode ----------
function doelVan(it) {
  return it.type === 'mat' ? 'mat' : it.type === 'slaalles' ? 'slaalles' : it.type === 'uitspelen' ? 'uitspelen' : (it.doel || 'exact');
}

// Na de eerste fout: eerst orienteren, zoals op de werkbladen (omcirkelen, vluchtvelden, rode pijl voor het schaak).
function orienteer() {
  const it = st.it;
  if (!spel || !['zet', 'mat'].includes(it.type)) return;
  const fen = spel.fen(), doel = doelVan(it);
  let tekst = '';
  if (spel.schaak()) {
    const k = koningVeld(fen);
    const g = schaakgevers(fen);
    if (k && g.length) { bord.pijlen(g.map((v) => [v, k, 'rood'])); tekst = 'De rode pijl toont wie schaak geeft. Hef het schaak op: slaan, ertussen zetten of weggaan.'; }
  } else if (doel === 'mat') {
    const v = vluchtveldenTegenstander(fen);
    if (v.length) { bord.markeer(v, 'groen'); tekst = 'Groen: daar kan de koning nu nog heen. Na jouw zet moet hij schaak staan en mag geen groen veld meer vrij zijn.'; }
    else tekst = 'De koning kan nu nergens heen. Zoek een veilig schaak.';
  } else if (doel === 'beste' && it.moetSlaan) {
    const k = slaKansen(fen);
    if (k.length) { bord.markeer(k.map((x) => x.veld), 'keuze'); tekst = 'Omcirkeld: deze stukken kan je slaan. Welke staat niet gedekt?'; }
  } else if (doel === 'beste') {
    const g = inGevaar(fen, spel.beurt());
    if (g.length) { bord.markeer(g, 'keuze'); tekst = 'Omcirkeld: dit stuk van jou staat in gevaar. Weggaan, dekken, slaan of ertussen?'; }
  } else if (doel === 'veiligaanval' || doel === 'schaak') {
    tekst = 'Denk eraan: na jouw zet mag de tegenstander je stuk niet kunnen slaan.';
  }
  if (tekst) { $('#hintvak').textContent = tekst; $('#hintvak').hidden = false; }
}

// Na de tweede fout: een gerichte vraag (stapsgewijze aanpak uit de handleiding).
function stelHulpvraag() {
  const it = st.it;
  if (!spel || !['zet', 'mat'].includes(it.type) || (it.hints && it.hints.length)) return;
  const doel = doelVan(it);
  let lijst = null;
  if (spel.schaak()) lijst = VRAGEN.schaakop;
  else if (doel === 'mat') lijst = VRAGEN.mat;
  else if (doel === 'beste') lijst = it.moetSlaan ? VRAGEN.slaan : VRAGEN.verdedigen;
  else if (doel === 'veiligaanval') lijst = VRAGEN.aanval;
  else if (doel === 'schaak') lijst = VRAGEN.schaak;
  if (lijst) { $('#hintvak').textContent = lijst.join(' '); $('#hintvak').hidden = false; }
}

// "Zet niet zomaar terug": speel de foute zet, laat het antwoord van de tegenstander zien en zet dan terug.
async function toonWeerlegging(fenVoor, zet, tekst, matDoel = false) {
  const proef = new Spel(fenVoor);
  const gedaan = proef.doe({ from: zet.from, to: zet.to, promotion: zet.promotion });
  if (!gedaan) return false;
  const w = weerlegging(proef.fen(), matDoel);
  if (!w) return false;
  const mijn = st;
  st.fouten++;
  geluid('fout');
  bord.modus = 'geen';
  bord.wisPijlen(); bord.wisMarkeringen();
  const anim = !bord.sleepZet; bord.sleepZet = false;
  await speelZet(gedaan, anim);
  bord.zetStelling(proef.bord());
  const fb = $('#feedback');
  fb.textContent = tekst ? `${tekst} Kijk wat er dan gebeurt...` : 'Kijk wat er dan gebeurt...';
  fb.className = 'feedback info';
  await wacht(700);
  if (st !== mijn) return true;
  proef.doe(w.zet);
  await speelZet(w.zet);
  bord.zetStelling(proef.bord());
  bord.pijlen([[w.zet.from, w.zet.to, 'rood']]);
  fb.textContent = w.tekst;
  fb.className = 'feedback fout';
  zeg($('#ballon'), 'fout');
  await wacht(2600);
  if (st !== mijn) return true;
  spel = new Spel(fenVoor);
  bord.modus = 'zet';
  tekenStelling();
  fb.textContent = 'Ik zette het terug. Probeer het nog eens.';
  fb.className = 'feedback info';
  if (st.fouten === 1) orienteer(); else if (st.fouten === 2) stelHulpvraag();
  zetKnoppen();
  return true;
}

function zinFout() {
  const bijna = st.it.fouttekst;
  return bijna || 'Bijna! Probeer het nog eens.';
}

function gelukt() {
  st.klaar = true;
  const sec = (performance.now() - st.begin) / 1000;
  let sterren = 0;
  if (!st.leren) sterren = st.oplossing ? 1 : (st.fouten > 0 || st.hint || st.teVeel) ? 2 : 3;
  if (st.vasteSterren !== undefined) sterren = st.vasteSterren;
  let xp;
  if (dagModus) {
    xp = V.registreerDag(dagDatum, st.it.id, sterren);
  } else if (extraModus) {
    xp = V.registreerExtra(missie.id, { sterren, fouten: st.fouten, seconden: sec });
    extraReeks++;
    const m = V.missie(missie.id);
    const nieuwNiveau = Math.min(3, 1 + Math.floor(((m.extra && m.extra.opgelost) || 0) / 12));
    if (!dagModus && nieuwNiveau > extraNiveau) { extraNiveau = nieuwNiveau; toast('Knap! De extra oefeningen worden nu iets moeilijker.'); }
  } else {
    xp = V.registreer(missie.id, st.it.id, { sterren, fouten: st.fouten, seconden: sec });
  }
  geluid('goed');
  zeg($('#ballon'), 'goed');
  const fb = $('#feedback');
  fb.className = 'feedback goed';
  fb.textContent = (st.it.na ? st.it.na + ' ' : '') + (sterren ? `${'★'.repeat(sterren)}${'☆'.repeat(3 - sterren)}` : '') + (xp ? `  +${xp} XP` : '');
  bord.modus = 'geen';
  bord.wisPijlen();
  if (st.it.type === 'velden') { bord.wisMarkeringen(); bord.markeer(st.juisteVelden || [], 'groen'); }
  controleerBadges(sterren);
  toonXp();
  zetKnoppen();
  bouwPunten();
  if (!extraModus && !dagModus) {
    if (!st.it.herhaling) uitslag[st.it.id] = { goed: st.fouten === 0 && !st.hint && !st.oplossing, soort: soortVan(st.it) };
    controleerMissieKlaar(); biedOverslaanAan(); regel7080(); toonOverslaanMeter();
  }
}

// ---------- de 70 tot 80%-regel uit de handleiding ----------
// Minder dan 70% in een keer goed: niet laten doormodderen, eerst herhalen en kijken naar de AARD van de fouten.
const uitslag = {};
let herhaaldBlok = new Set();
function soortVan(it) {
  const d = doelVan(it);
  if (d === 'beste') return it.moetSlaan ? 'slaan' : 'verdedigen';
  return d === 'exact' ? it.type : d;
}
const RAAD = {
  mat: 'Bij mat: kijk eerst naar alle velden waar de koning nog heen kan. Je zet moet ze allemaal afpakken.',
  slaan: 'Bij slaan: kijk altijd of het stuk gedekt staat. Sla liefst een ongedekt stuk.',
  verdedigen: 'Bij verdedigen: weggaan, dekken, slaan of ertussen zetten. En kijk daarna wat de tegenstander kan.',
  veiligaanval: 'Bij aanvallen: je eigen stuk moet veilig staan. Wat kan de tegenstander slaan?',
  schaak: 'Bij schaak geven: kan je stuk daarna geslagen worden?',
  velden: 'Bij velden zoeken: volg rustig elke lijn, rij en diagonaal tot aan de rand of een stuk.',
  benoem: 'Bij een veld benoemen: eerst de letter onderaan, dan het cijfer opzij.',
  keuze: 'Lees de vraag rustig en kijk naar het hele bord.',
  ruil: 'Bij ruilen: tel wat je wint en wat je verliest. Dame 9, toren 5, loper en paard 3, pion 1.',
  zet: 'Kijk na elke zet: wat kan de tegenstander nu spelen?',
};
function regel7080() {
  const it = st.it;
  if (!['oefenen', 'mix'].includes(it.blok) || herhaaldBlok.has(it.blok)) return;
  const volgende = items[huidig + 1];
  if (volgende && volgende.blok === it.blok) return; // pas aan het einde van de reeks
  const blok = items.filter((x) => x.blok === it.blok && !x.herhaling);
  const res = blok.map((x) => uitslag[x.id]).filter(Boolean);
  if (res.length < Math.min(5, blok.length)) return;
  const deel = res.filter((r) => r.goed).length / res.length;
  if (deel >= 0.7) return;
  herhaaldBlok.add(it.blok);
  const telling = {};
  for (const r of res) if (!r.goed) telling[r.soort] = (telling[r.soort] || 0) + 1;
  const top = Object.entries(telling).sort((a, b) => b[1] - a[1])[0];
  const lastig = blok.filter((x) => uitslag[x.id] && !uitslag[x.id].goed).slice(0, 4);
  const vak = document.createElement('div'); vak.className = 'overslaan herhaal';
  const t = document.createElement('p'); t.className = 'vraag';
  t.textContent = `Dat was pittig: ${Math.round(deel * 100)}% lukte in een keer. Zullen we de ${lastig.length} lastigste nog eens doen? ${top ? RAAD[top[0]] || RAAD.zet : ''}`;
  const rij = document.createElement('div'); rij.className = 'rij';
  const ja = document.createElement('button'); ja.className = 'knop accent'; ja.textContent = 'Ja, nog eens oefenen';
  const nee = document.createElement('button'); nee.className = 'knop'; nee.textContent = 'Nee, verder';
  ja.addEventListener('click', () => {
    items.splice(huidig + 1, 0, ...lastig.map((x) => ({ ...x, herhaling: true })));
    vak.remove(); bouwPunten(); open(huidig + 1);
  });
  nee.addEventListener('click', () => vak.remove());
  rij.append(ja, nee); vak.append(t, rij);
  $('.kaart').appendChild(vak);
}

// Gaat het goed? Na minstens 10 sterke oefeningen mag je de reeks afmaken of doorgaan naar de volgende missie.
const OVERSLAAN_MIN = 10, OVERSLAAN_GEMIDDELDE = 2.5;
let overslaanGetoond = false;
// Zichtbaar maken hoe ver je bent: na genoeg sterke oefeningen mag je de rest overslaan.
function toonOverslaanMeter() {
  const vak = $('#overslaanMeter'); if (!vak || extraModus || dagModus) return;
  const m = V.missie(missie.id);
  const oef = items.filter((it) => ['oefenen', 'mix'].includes(it.blok) && !it.herhaling);
  if (m.klaar || m.meester || missie.toets || oef.length <= OVERSLAAN_MIN) { vak.hidden = true; return; }
  const gedaan = oef.filter((it) => m.gedaan[it.id]);
  const sterren = gedaan.reduce((t, it) => t + (m.sterren[it.id] || 0), 0);
  const gem = gedaan.length ? sterren / gedaan.length : 0;
  const nog = Math.max(0, OVERSLAAN_MIN - gedaan.length);
  vak.hidden = false;
  $('#omVul').style.width = `${Math.round((Math.min(gedaan.length, OVERSLAAN_MIN) / OVERSLAAN_MIN) * 100)}%`;
  vak.classList.toggle('bijna', nog <= 3 && gem >= OVERSLAAN_GEMIDDELDE);
  if (nog > 0 && gem >= OVERSLAAN_GEMIDDELDE) $('#omTekst').textContent = `Nog ${nog} goed en je mag de rest overslaan`;
  else if (nog > 0) $('#omTekst').textContent = `Nog ${nog} oefeningen. Speel ze met 3 sterren, dan mag je de rest overslaan`;
  else if (gem >= OVERSLAAN_GEMIDDELDE) $('#omTekst').textContent = 'Je mag de rest overslaan!';
  else $('#omTekst').textContent = 'Speel een paar oefeningen met 3 sterren, dan mag je de rest overslaan';
}

function biedOverslaanAan() {
  const m = V.missie(missie.id);
  if (m.klaar || m.meester || m.overslaanNee || overslaanGetoond || missie.toets) return;
  const oef = items.filter((it) => ['oefenen', 'mix'].includes(it.blok));
  const gedaan = oef.filter((it) => m.gedaan[it.id]);
  if (gedaan.length < OVERSLAAN_MIN || gedaan.length >= oef.length) return;
  const sterren = gedaan.reduce((s, it) => s + (m.sterren[it.id] || 0), 0);
  if (sterren / gedaan.length < OVERSLAAN_GEMIDDELDE) return;
  overslaanGetoond = true;
  const vak = document.createElement('div'); vak.className = 'overslaan';
  const t = document.createElement('p'); t.className = 'vraag';
  t.textContent = `Knap! Je deed al ${gedaan.length} oefeningen heel goed. Wil je de reeks afmaken, of meteen door naar de volgende missie?`;
  const rij = document.createElement('div'); rij.className = 'rij';
  const af = document.createElement('button'); af.className = 'knop'; af.textContent = 'Reeks afmaken';
  const door = document.createElement('button'); door.className = 'knop accent'; door.textContent = 'Overslaan en doorgaan';
  af.addEventListener('click', () => { m.overslaanNee = true; V.bewaar(); vak.remove(); });
  door.addEventListener('click', () => {
    V.zetMeester(missie.id);
    confetti(); geluid('klaar');
    toast('Missie voltooid! De volgende missie staat open.');
    setTimeout(() => { location.href = 'kamp.html'; }, 1600);
  });
  rij.append(af, door); vak.append(t, rij);
  $('.kaart').appendChild(vak);
}

function controleerBadges(sterren) {
  const d = V.laad();
  const nieuw = [];
  if (st.it.type === 'mat' || st.it.doel === 'mat' || st.it.type === 'uitspelen') if (V.geefBadge('eerste-mat')) nieuw.push('eerste-mat');
  if (d.opRij >= 10 && V.geefBadge('tien-op-rij')) nieuw.push('tien-op-rij');
  if (sterren === 3 && V.geefBadge('eerste-drie-sterren')) nieuw.push('eerste-drie-sterren');
  for (const b of nieuw) toast(`Nieuwe badge: ${BADGES[b]}`);
}

let toetsGemeld = false;
function controleerMissieKlaar() {
  const m = V.missie(missie.id);
  if (m.klaar) return;
  const verplicht = items.filter((it) => it.blok !== 'bonus');
  if (verplicht.every((it) => m.gedaan[it.id])) {
    // Kampioenstoets: pas veroverd met genoeg sterren
    if (missie.toets && V.sterrenVan(missie.id) < (missie.minSterren || 0)) {
      if (!toetsGemeld) toast(`Je hebt ${V.sterrenVan(missie.id)} sterren. Voor de oorkonde heb je er ${missie.minSterren} nodig. Speel oefeningen opnieuw voor meer sterren!`);
      toetsGemeld = true;
      return;
    }
    V.markeerKlaar(missie.id);
    if (missie.toets) setTimeout(() => { toast('Kampioen! Je oorkonde staat in het Trainingskamp.'); setTimeout(() => { location.href = 'kamp.html#oorkondes'; }, 2600); }, 1200);
    setTimeout(() => {
      confetti(); geluid('klaar');
      zeg($('#ballon'), 'klaar');
      toast(`Missie volbracht! Je hebt ${V.sterrenVan(missie.id)} sterren.`);
    }, 500);
  }
}

// ---------- zetten ----------
async function speelZet(zet, animeren = true) {
  if (animeren) await bord.animeer(zet.from, zet.to, 320);
  geluid('zet');
}

async function opZet(van, naar) {
  if (st.klaar || !spel) return;
  const it = st.it;
  let zet = spel.vind(van, naar);
  if (zet && zet.promotion) {
    const keuze = await kiesPromotie(zet.color);
    zet = { ...zet, promotion: keuze, from: van, to: naar };
  }
  if (!zet) {
    const s = spel.stuk(van);
    if (s && spel.schaak() && spel.kanBewegen(van, naar))
      return fout(naar, 'Dan blijft je koning schaak staan. Dat mag niet: zoek een zet die het schaak opheft.');
    if (s && spel.kanBewegen(van, naar))
      return fout(naar, 'Dan zou je eigen koning schaak komen te staan. Dat mag niet.');
    return fout(naar, s ? `Zo kan ${s.type === 'n' ? 'het' : 'de'} ${STUKNAAM[s.type]} niet bewegen.` : undefined);
  }
  const doel = it.type === 'mat' ? 'mat' : it.type === 'slaalles' ? 'slaalles' : it.type === 'uitspelen' ? 'uitspelen' : (it.doel || 'exact');
  const anim = !bord.sleepZet;
  bord.sleepZet = false;
  bord.wisPijlen();

  if (doel === 'exact') {
    const verwacht = (it.oplossing || [])[st.ply];
    const alternatief = (it.ookGoed || []).includes(van + naar);
    if (!verwacht || (verwacht.slice(0, 4) !== van + naar && !alternatief)) {
      const fenVoor = spel.fen();
      const b = besteZetten(spel);
      const mijn = b.scores.find((x) => x.van === van && x.naar === naar);
      if (mijn && b.max - mijn.score >= 2 && await toonWeerlegging(fenVoor, zet, 'Die zet kost iets.')) return;
      return fout(naar);
    }
    if (verwacht.length === 5 && zet.promotion && verwacht[4] !== zet.promotion) return fout(naar, 'Goed veld! Maar kies hier een ander stuk om in te promoveren.');
    spel.doe(zet); await speelZet(zet, anim); bord.zetStelling(spel.bord()); st.ply++;
    return volgendeInReeks();
  }

  if (doel === 'veld' || doel === 'slaan') {
    const doelen = [].concat(it.doelveld || []);
    const ok = doelen.includes(naar) && (doel === 'veld' || zet.captured);
    if (!ok) return fout(naar);
    spel.doe(zet); await speelZet(zet, anim); bord.zetStelling(spel.bord());
    return gelukt();
  }

  if (doel === 'veiligaanval') {
    if (zet.captured) return fout(naar, 'Hier sla je een stuk. De opdracht is: aanvallen, nog niet slaan.');
    spel.doe(zet);
    const aanval = valtAan(spel, naar);
    const veilig = staatVeilig(spel, naar);
    if (aanval && veilig) { await speelZet(zet, anim); bord.zetStelling(spel.bord()); return gelukt(); }
    spel.terug();
    if (!aanval) return fout(naar, 'Vanaf dat veld val je nog geen stuk van de tegenstander aan.');
    if (await toonWeerlegging(spel.fen(), zet, 'Je valt aan, maar staat je stuk veilig?')) return;
    return fout(naar, 'Je valt aan, maar daar kan de tegenstander je stuk slaan. Zoek een veilig veld.');
  }

  if (doel === 'beste') {
    if (it.moetSlaan && !zet.captured) return fout(naar, 'Zoek een stuk dat je kan slaan zonder iets terug te verliezen.');
    const { beste, max, scores } = besteZetten(spel);
    const mijn = scores.find((x) => x.van === van && x.naar === naar);
    if (beste.some((x) => x.van === van && x.naar === naar)) {
      spel.doe(zet); await speelZet(zet, anim); bord.zetStelling(spel.bord());
      return gelukt();
    }
    const verlies = mijn ? max - mijn.score : 0;
    let tekst = it.fouttekst || 'Bijna! Na die zet kan de tegenstander iets van je winnen. Kijk goed wat er aangevallen staat.';
    if (mijn && zet.captured && verlies > 0) tekst = 'Dat stuk is gedekt. Na het slaan verlies je je eigen stuk. Zoek een ongedekt stuk.';
    else if (mijn && verlies >= 3) tekst = it.fouttekst || 'Pas op: dan verlies je een stuk. Kijk wat de tegenstander allemaal aanvalt.';
    if (verlies >= 1 && await toonWeerlegging(spel.fen(), zet, zet.captured ? 'Dat stuk is gedekt.' : '')) return;
    return fout(naar, tekst);
  }

  if (doel === 'schaak') {
    spel.doe(zet);
    const ok = spel.schaak() && (!it.veilig || staatVeilig(spel, naar));
    if (ok) { await speelZet(zet, anim); bord.zetStelling(spel.bord()); return gelukt(); }
    const wasSchaak = spel.schaak();
    spel.terug();
    if (wasSchaak && await toonWeerlegging(spel.fen(), zet, 'Dat is schaak.')) return;
    return fout(naar, wasSchaak ? 'Dat is schaak, maar daar kan je stuk geslagen worden. Zoek een veilig schaak.' : 'Dat is nog geen schaak. Valt je stuk de koning aan?');
  }

  if (doel === 'vrij') {
    spel.doe(zet); await speelZet(zet, anim); bord.zetStelling(spel.bord());
    return gelukt();
  }

  if (doel === 'mat') {
    const diepte = it.diepte || Math.max(1, Math.ceil((it.oplossing || ['x']).length / 2));
    const rest = diepte - st.eigenZetten;
    spel.doe(zet);
    if (spel.mat()) { await speelZet(zet, anim); bord.zetStelling(spel.bord()); return gelukt(); }
    if (rest > 1 && spel.allesLeidtTotMat(rest - 1)) {
      await speelZet(zet, anim); bord.zetStelling(spel.bord());
      st.eigenZetten++;
      $('#feedback').textContent = 'Goed begin! Wat doet zwart nu?';
      $('#feedback').className = 'feedback info';
      await wacht(600);
      const antwoord = kiesAntwoordInMatOefening(spel, (it.oplossing || [])[st.eigenZetten * 2 - 1]);
      if (antwoord) { spel.doe(antwoord); await speelZet(antwoord); bord.zetStelling(spel.bord()); }
      $('#feedback').textContent = 'En nu de afmaker!';
      return;
    }
    spel.terug();
    if (spel.echt && await toonWeerlegging(spel.fen(), zet, 'Dat is nog geen mat.', true)) return;
    return fout(naar, spel.echt ? 'Dat is nog geen mat. Kan de koning nog weg?' : undefined);
  }

  if (doel === 'slaalles') {
    bewaarVoorTerug();
    spel.doe(zet); await speelZet(zet, anim);
    spel.geefBeurt(st.speler);
    bord.zetStelling(spel.bord());
    st.zetten++; updateTeller();
    const tegen = st.speler === 'w' ? 'b' : 'w';
    if (spel.aantalStukken(tegen) === 0) {
      if (it.maxZetten && st.zetten > it.maxZetten) {
        st.teVeel = true;
        $('#feedback').textContent = `Alles geslagen! Het kan ook in ${it.maxZetten} zetten.`;
      }
      return gelukt();
    }
    if (it.maxZetten && st.zetten === it.maxZetten + 1) {
      $('#feedback').textContent = `Dat worden meer dan ${it.maxZetten} zetten. Ga gerust verder, of druk op Opnieuw.`;
      $('#feedback').className = 'feedback info';
    }
    return;
  }

  if (doel === 'uitspelen') {
    const voor = spel.aantalStukken(st.speler);
    bewaarVoorTerug();
    spel.doe(zet); await speelZet(zet, anim); bord.zetStelling(spel.bord());
    st.zetten++; updateTeller();
    if (spel.mat()) return gelukt();
    if (spel.pat()) {
      fout(null, 'Oei, pat! De koning kan niet bewegen maar staat niet schaak. Dat is remise. Ik zet je zet terug.');
      bord.modus = 'geen'; await wacht(2000); return zetTerug(false);
    }
    bord.modus = 'geen';
    await wacht(450);
    const antw = kiesVerdediging(spel);
    if (antw) { spel.doe(antw); await speelZet(antw); bord.zetStelling(spel.bord()); }
    bord.modus = 'zet';
    if (spel.aantalStukken(st.speler) < voor) {
      fout(antw && antw.to, 'Oei, je stuk werd geslagen. Hou je stukken gedekt. Ik zet het terug.');
      bord.modus = 'geen'; await wacht(2000); return zetTerug(false);
    }
    if (it.maxZetten && st.zetten >= it.maxZetten) {
      $('#feedback').textContent = 'Dat duurt lang. Bekijk de tip en probeer opnieuw.';
      $('#feedback').className = 'feedback info';
      $('#hint').classList.add('licht-op');
    }
    return;
  }
}

// ---------- zet terug (uitspelen en sla alles) ----------
function bewaarVoorTerug() {
  st.geschiedenis.push({ fen: spel.fen(), zetten: st.zetten });
  zetKnoppen();
}

function zetTerug(doorKind = true) {
  const vorig = st.geschiedenis.pop();
  if (!vorig || st.klaar) return;
  spel = new Spel(vorig.fen);
  st.zetten = vorig.zetten;
  if (doorKind) st.hint = true; // zelf terugzetten telt als hulp: maximaal 2 sterren
  bord.modus = 'zet';
  bord.kleurAanZet = st.speler;
  tekenStelling(); updateTeller(); zetKnoppen();
  if (doorKind) { $('#feedback').textContent = 'Zet teruggezet. Probeer iets anders.'; $('#feedback').className = 'feedback info'; }
}

function herstart() {
  const f = st.fouten, h = st.hint, o = st.oplossing;
  spel = new Spel(st.it.fen);
  Object.assign(st, { ply: 0, eigenZetten: 0, zetten: 0, fouten: f, hint: h, oplossing: o, geschiedenis: [] });
  bord.modus = 'zet';
  tekenStelling(); updateTeller(); zetKnoppen();
}

async function volgendeInReeks() {
  const opl = st.it.oplossing;
  if (st.ply >= opl.length) return gelukt();
  // Is de volgende zet van de tegenstander? Dan speelt de app die zelf.
  const van = opl[st.ply].slice(0, 2);
  const stuk = spel.stuk(van);
  if (stuk && stuk.color !== st.speler) {
    bord.modus = 'geen';
    await wacht(500);
    const z = spel.doe(opl[st.ply]);
    if (z) { await speelZet(z); bord.zetStelling(spel.bord()); }
    st.ply++;
    bord.modus = 'zet';
    if (st.ply >= opl.length) return gelukt();
  } else {
    spel.geefBeurt(st.speler);
  }
  $('#feedback').textContent = st.leren ? 'Goed zo. En nu de volgende zet.' : 'Goed! Ga verder.';
  $('#feedback').className = 'feedback info';
  if (st.it.pijlenPerZet && st.it.pijlenPerZet[st.ply]) bord.pijlen(st.it.pijlenPerZet[st.ply]);
}

// ---------- velden aanklikken ----------
function juisteVelden() {
  const v = st.it.velden;
  if (typeof v === 'string' && v.startsWith('auto:')) return spel.bereik(v.slice(5));
  return v || [];
}

function opKlik(veld) {
  if (st.it.type === 'race') return raceKlik(veld); // ook na het halen mag je je record verbeteren
  if (st.klaar) return;
  if (st.it.type === 'plaats') return plaatsKlik(veld);
  if (st.it.enkelKlik) {
    if ((st.it.velden || []).includes(veld)) { st.juisteVelden = [veld]; return gelukt(); }
    return fout(veld, `Dat is ${veld}. Zoek ${st.it.velden[0]}.`);
  }
  if (st.gekozen.has(veld)) st.gekozen.delete(veld); else st.gekozen.add(veld);
  geluid('zet');
  tekenStelling();
}

function controleerVelden() {
  if (st.klaar) return;
  const juist = new Set(juisteVelden());
  st.juisteVelden = [...juist];
  const fouteKeuzes = [...st.gekozen].filter((v) => !juist.has(v));
  const missend = [...juist].filter((v) => !st.gekozen.has(v));
  if (!fouteKeuzes.length && !missend.length) return gelukt();
  fouteKeuzes.forEach((v) => bord.flits(v, 'rood'));
  let t = '';
  if (fouteKeuzes.length) t += `${fouteKeuzes.length} ${fouteKeuzes.length === 1 ? 'veld klopt' : 'velden kloppen'} niet (rood). `;
  if (missend.length) t += `Er ${missend.length === 1 ? 'ontbreekt nog 1 veld' : `ontbreken nog ${missend.length} velden`}.`;
  fout(null, t.trim());
}

// ---------- meerkeuze ----------
function kies(i, knop) {
  if (st.klaar) return;
  if (i === st.it.juist) {
    knop.classList.add('juist');
    document.querySelectorAll('.keuze').forEach((b) => { b.disabled = true; });
    return gelukt();
  }
  knop.classList.add('mis');
  setTimeout(() => knop.classList.remove('mis'), 600);
  fout(null, st.it.fouttekst || 'Bijna! Kijk nog eens goed naar het bord.');
}

// ---------- toon het mij / toon oplossing ----------
async function toonOplossing() {
  const it = st.it;
  if (!st.leren) st.oplossing = true;
  $('#toon').disabled = true;
  try {
    if (it.type === 'keuze' || it.type === 'ruil') {
      const b = document.querySelectorAll('.keuze')[it.juist];
      b.classList.add('wijs');
      $('#feedback').textContent = it.waarom || 'Dit is het juiste antwoord. Klik erop.';
      $('#feedback').className = 'feedback info';
      return;
    }
    if (it.type === 'velden') {
      const juist = juisteVelden();
      bord.markeer(juist, 'groen');
      $('#feedback').textContent = 'Kijk goed: dit zijn de juiste velden. Probeer ze nu zelf.';
      $('#feedback').className = 'feedback info';
      await wacht(2600);
      st.gekozen.clear(); tekenStelling();
      return;
    }
    if (it.type === 'benoem') {
      $('#feedback').textContent = `Het antwoord is ${it.veld}. Tik het nu zelf in.`;
      $('#feedback').className = 'feedback info';
      bord.markeer([it.veld], 'groen');
      return;
    }
    if (it.type === 'plaats') {
      const doelen = it.toon || [];
      bord.markeer(doelen, 'groen');
      $('#feedback').textContent = it.waarom || 'Kijk naar de groene velden en probeer opnieuw.';
      $('#feedback').className = 'feedback info';
      return;
    }
    if (it.type === 'race') return;
    if (it.type === 'uitspelen') {
      const tips = it.hints || [];
      $('#hintvak').textContent = tips.join(' ');
      $('#hintvak').hidden = !tips.length;
      return;
    }
    // zetten voordoen vanaf de beginstelling
    const opl = it.oplossing || [];
    if (!opl.length) return;
    const demo = new Spel(it.fen);
    bord.modus = 'geen';
    bord.zetStelling(demo.bord());
    for (const u of opl) {
      const z = demo.doe(u);
      if (!z) break;
      bord.pijlen([[z.from, z.to, 'oranje']]);
      await wacht(350);
      await bord.animeer(z.from, z.to, 650);
      bord.zetStelling(demo.bord());
      bord.wisPijlen();
      if (it.type === 'slaalles') demo.geefBeurt(st.speler);
      await wacht(350);
    }
    await wacht(900);
    $('#feedback').textContent = st.leren ? 'Nu jij! Doe het na.' : 'Zie je het? Doe het nu zelf.';
    $('#feedback').className = 'feedback info';
    herstart();
  } finally {
    $('#toon').disabled = false;
  }
}

// ---------- benoem het veld ----------
function benoemKies(letter, cijfer) {
  if (st.klaar) return;
  if (letter) st.letter = letter;
  if (cijfer) st.cijfer = cijfer;
  geluid('zet');
  $('#benoemToon').textContent = `${st.letter || '_'} ${st.cijfer || '_'}`;
  if (st.letter && st.cijfer) {
    const antwoord = st.letter + st.cijfer;
    if (antwoord === st.it.veld) { $('#benoemToon').textContent = antwoord; return gelukt(); }
    fout(antwoord, `${antwoord} is niet juist. ${st.letter === st.it.veld[0] ? 'De letter klopt al!' : st.cijfer === st.it.veld[1] ? 'Het cijfer klopt al!' : 'Kijk eerst onderaan voor de letter.'}`);
    st.letter = ''; st.cijfer = '';
    setTimeout(() => { if (!st.klaar) $('#benoemToon').textContent = '_ _'; }, 900);
  }
}

// ---------- plaats een stuk ----------
function tekenBakje() {
  const bak = $('#bakje'); if (!bak) return;
  bak.innerHTML = '';
  if (!st.tray.length) return;
  if (st.gekozenStuk === undefined || st.gekozenStuk >= st.tray.length) st.gekozenStuk = 0;
  st.tray.forEach((l, i) => {
    const b = document.createElement('button');
    b.className = 'bakstuk' + (i === st.gekozenStuk ? ' gekozen' : '');
    b.setAttribute('aria-label', `Stuk ${i + 1}`);
    const img = document.createElement('img'); img.src = `assets/stukken/${STUKLETTER[l]}.svg`; img.alt = '';
    b.appendChild(img);
    b.addEventListener('click', () => { st.gekozenStuk = i; tekenBakje(); });
    bak.appendChild(b);
  });
  const t = document.createElement('span'); t.className = 'teller'; t.textContent = 'Kies een stuk en tik dan op een veld.';
  bak.appendChild(t);
}

function plaatsKlik(veld) {
  if (bord.stukken.has(veld)) {
    // eigen geplaatst stuk terug in het bakje
    const idx = st.geplaatst.findIndex((g) => g.veld === veld);
    if (idx >= 0) { const g = st.geplaatst.splice(idx, 1)[0]; spel.verwijder(veld); st.tray.push(g.letter); tekenStelling(); tekenBakje(); }
    return;
  }
  const l = st.tray[st.gekozenStuk || 0];
  if (!l) return;
  spel.plaats(veld, l);
  st.geplaatst.push({ veld, letter: l });
  st.tray.splice(st.gekozenStuk || 0, 1);
  geluid('zet');
  tekenStelling(); tekenBakje();
  if (!st.tray.length) controleerPlaats();
}

function controleerPlaats() {
  const it = st.it;
  let ok = false;
  let uitleg = null;
  const slachtoffer = (it.stukken || ['Q'])[0] === (it.stukken || ['Q'])[0].toUpperCase() ? 'b' : 'w';
  if (it.doel === 'mat') { spel.geefBeurt(slachtoffer); ok = spel.mat(); }
  else if (it.doel === 'veiligaanval') {
    const v = st.geplaatst[0].veld;
    const aanval = valtAan(spel, v), veilig = staatVeilig(spel, v);
    ok = aanval && veilig;
    if (!aanval) uitleg = 'Vanaf dat veld val je nog niets aan. Kijk langs de lijnen van je stuk.';
    else if (!veilig) uitleg = 'Je valt aan, maar daar kan de tegenstander je stuk slaan. Zoek een veilig veld.';
  }
  else if (it.doelStand) ok = spel.stand() === it.doelStand.split(' ')[0];
  if (ok) return gelukt();
  const fouteVelden = it.doelStand ? st.geplaatst.filter((g) => new Spel(it.doelStand).stuk(g.veld)?.type !== g.letter.toLowerCase()).map((g) => g.veld) : st.geplaatst.map((g) => g.veld);
  fout(fouteVelden[0], uitleg || (it.doel === 'mat' ? 'Dat is nog geen mat. Kan de koning nog weg of het stuk slaan?' : `${fouteVelden.length} ${fouteVelden.length === 1 ? 'stuk staat' : 'stukken staan'} nog niet goed. Ze gaan terug in het bakje.`));
  setTimeout(() => {
    for (const g of st.geplaatst.filter((x) => !it.doelStand || fouteVelden.includes(x.veld))) { spel.verwijder(g.veld); st.tray.push(g.letter); }
    st.geplaatst = st.geplaatst.filter((x) => it.doelStand && !fouteVelden.includes(x.veld));
    if (it.doel === 'mat') spel.geefBeurt(slachtoffer === 'b' ? 'w' : 'b');
    tekenStelling(); tekenBakje();
  }, 700);
}

// ---------- veldenrace ----------
function startRace() {
  const it = st.it;
  st.raceScore = 0; st.raceEinde = performance.now() + (it.duur || 60) * 1000;
  $('#raceStart').hidden = true;
  nieuwRaceVeld();
  raceTimer = setInterval(() => {
    const rest = Math.max(0, Math.ceil((st.raceEinde - performance.now()) / 1000));
    $('#raceStand').textContent = `Score: ${st.raceScore}   Tijd: ${rest} s`;
    if (rest <= 0) eindeRace();
  }, 200);
}

function nieuwRaceVeld() {
  let v;
  do { v = 'abcdefgh'[Math.floor(Math.random() * 8)] + (1 + Math.floor(Math.random() * 8)); } while (v === st.raceVeld);
  st.raceVeld = v;
  $('#raceVeld').textContent = v;
}

function raceKlik(veld) {
  if (!raceTimer) return;
  if (veld === st.raceVeld) { st.raceScore++; geluid('zet'); bord.markeer([veld], 'groen'); setTimeout(() => bord.wisMarkeringen(), 180); nieuwRaceVeld(); }
  else { bord.flits(veld, 'rood'); geluid('fout'); }
}

function eindeRace() {
  clearInterval(raceTimer); raceTimer = null;
  const it = st.it, score = st.raceScore;
  const d = it.drempels || [8, 15, 22];
  st.vasteSterren = score >= d[2] ? 3 : score >= d[1] ? 2 : score >= d[0] ? 1 : 0;
  const m = V.missie(missie.id);
  m.record = m.record || {};
  const nieuwRecord = !m.record[it.id] || score > m.record[it.id];
  if (nieuwRecord) { m.record[it.id] = score; V.bewaar(); }
  $('#raceVeld').textContent = `${score} velden`;
  $('#raceStand').textContent = nieuwRecord ? 'Nieuw record!' : `Je record: ${m.record[it.id]}`;
  $('#raceStart').hidden = false; $('#raceStart').textContent = 'Nog eens';
  if (st.klaar) { V.registreer(missie.id, it.id, { sterren: st.vasteSterren, fouten: 0, seconden: it.duur || 60 }); toonXp(); bouwPunten(); return; }
  if (st.vasteSterren === 0) { $('#feedback').textContent = `Je haalde er ${score}. Haal er ${d[0]} om deze opdracht te halen.`; $('#feedback').className = 'feedback info'; return; }
  gelukt();
}

// Testhaak: alleen actief met ?test=1 in het adres (voor automatische tests).
if (new URLSearchParams(location.search).get('test') === '1') window.__cs = { it: () => st.it, st: () => st, juist: () => juisteVelden(), items: () => items, open: (i) => open(i), zet: (v, n) => opZet(v, n), spel: () => spel, regel: () => regel7080(), uitslag };

start();

// ---------- spiekbriefje: de geheugensteun van de les ----------
function bouwSpiekbriefje() {
  const g = missie.geheugensteun;
  const knop = $('#spiek');
  if (!g || !knop) return;
  knop.hidden = false;
  const d = $('#spiekDialoog');
  $('#spiekTitel').textContent = g.titel || 'Spiekbriefje';
  const ul = $('#spiekLijst'); ul.replaceChildren();
  for (const regel of g.punten || []) { const li = document.createElement('li'); li.textContent = regel; ul.appendChild(li); }
  knop.addEventListener('click', () => { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); });
  $('#spiekDicht').addEventListener('click', () => d.close());
}
