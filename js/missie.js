// ChesSenne: het missiescherm. Speelt elke opdracht uit een missie-JSON af.
import { Bord } from './bord.js';
import { Spel } from './regels.js';
import { kiesVerdediging, kiesAntwoordInMatOefening } from './tegenstander.js';
import * as V from './voortgang.js';
import { laadStorm, zeg, zin } from './storm.js';
import { geluid, confetti } from './feest.js';
import { initAlgemeen, toast, BADGES, wisselVolledigScherm } from './algemeen.js';

const $ = (s) => document.querySelector(s);
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
const LEREN = ['uitleg', 'samen'];
const BLOKNAAM = { uitleg: 'Uitleg', samen: 'Samen doen', oefenen: 'Zelf oefenen', mix: 'Mix', bonus: 'Bonus' };
const STUKNAAM = { p: 'pion', n: 'paard', b: 'loper', r: 'toren', q: 'dame', k: 'koning' };

let missie, items = [], huidig = 0, bord = null, orientatie = null, spel = null;
let st = null; // toestand van de huidige opdracht

// ---------- opstart ----------
async function start() {
  initAlgemeen();
  await laadStorm();
  const pad = new URLSearchParams(location.search).get('m') || 'level1/demo-toren';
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
  for (const blok of missie.blokken) for (const it of blok.items) items.push({ ...it, blok: blok.soort });
  bouwBlokken();
  bouwPunten();
  koppelKnoppen();
  const m = V.missie(missie.id);
  const eersteOpen = items.findIndex((it) => !m.gedaan[it.id]);
  toonXp();
  const naam = V.instelling('naam');
  zeg($('#ballon'), 'start', naam ? `Hoi ${naam}! ${zin('start')}` : undefined);
  open(eersteOpen === -1 ? 0 : eersteOpen);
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
  bord.modus = it.type === 'velden' ? 'klik' : (['keuze', 'ruil'].includes(it.type) ? 'geen' : 'zet');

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
  const heeftHint = (st.it.hints && st.it.hints.length) > 0;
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
  if (huidig < items.length - 1) open(huidig + 1);
  else location.href = 'index.html';
}

function toonHint() {
  const h = st.it.hints || [];
  if (!h.length) return;
  const n = st.hintNr || 0;
  $('#hintvak').textContent = h[Math.min(n, h.length - 1)];
  $('#hintvak').hidden = false;
  st.hintNr = n + 1;
  if (!st.leren) st.hint = true;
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
  zetKnoppen();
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
  const xp = V.registreer(missie.id, st.it.id, { sterren, fouten: st.fouten, seconden: sec });
  geluid('goed');
  zeg($('#ballon'), 'goed');
  const fb = $('#feedback');
  fb.className = 'feedback goed';
  fb.textContent = (st.it.na ? st.it.na + ' ' : '') + (sterren ? `${'★'.repeat(sterren)}${'☆'.repeat(3 - sterren)}` : '') + (xp ? `  +${xp} XP` : '');
  bord.modus = 'geen';
  bord.wisPijlen();
  if (st.it.type === 'velden') { bord.wisMarkeringen(); bord.markeer(st.juisteVelden, 'groen'); }
  controleerBadges(sterren);
  toonXp();
  zetKnoppen();
  bouwPunten();
  controleerMissieKlaar();
}

function controleerBadges(sterren) {
  const d = V.laad();
  const nieuw = [];
  if (st.it.type === 'mat' || st.it.doel === 'mat' || st.it.type === 'uitspelen') if (V.geefBadge('eerste-mat')) nieuw.push('eerste-mat');
  if (d.opRij >= 10 && V.geefBadge('tien-op-rij')) nieuw.push('tien-op-rij');
  if (sterren === 3 && V.geefBadge('eerste-drie-sterren')) nieuw.push('eerste-drie-sterren');
  for (const b of nieuw) toast(`Nieuwe badge: ${BADGES[b]}`);
}

function controleerMissieKlaar() {
  const m = V.missie(missie.id);
  if (m.klaar) return;
  const verplicht = items.filter((it) => it.blok !== 'bonus');
  if (verplicht.every((it) => m.gedaan[it.id])) {
    V.markeerKlaar(missie.id);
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
  const zet = spel.vind(van, naar);
  if (!zet) {
    const s = spel.stuk(van);
    return fout(naar, s ? `Zo kan de ${STUKNAAM[s.type]} niet bewegen.` : undefined);
  }
  const doel = it.type === 'mat' ? 'mat' : it.type === 'slaalles' ? 'slaalles' : it.type === 'uitspelen' ? 'uitspelen' : (it.doel || 'exact');
  const anim = !bord.sleepZet;
  bord.sleepZet = false;
  bord.wisPijlen();

  if (doel === 'exact') {
    const verwacht = (it.oplossing || [])[st.ply];
    const alternatief = (it.ookGoed || []).includes(van + naar);
    if (!verwacht || (verwacht.slice(0, 4) !== van + naar && !alternatief)) return fout(naar);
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
  if (st.klaar) return;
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

start();
