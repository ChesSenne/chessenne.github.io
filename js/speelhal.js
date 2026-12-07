// ChesSenne: de Speelhal. Toont je rang, je volgende tegenstander, de ladder en je trofeeën.
import { laad, spel } from './voortgang.js';
import { RANGEN, TROFEE, TROFEENAAM, TRAINING, mijnRang, rangNaam, volgendePotje, magSpelen } from './ladder.js';
import { initAlgemeen } from './algemeen.js';

const $ = (s) => document.querySelector(s);
initAlgemeen();

const d = laad();
const s = spel();
const rang = mijnRang();
let keuze = volgendePotje();

function maak(tag, klasse, tekst) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (tekst != null) e.textContent = tekst;
  return e;
}

function toonRang() {
  const r = Math.min(rang, RANGEN.length - 1);
  $('#embleem').src = RANGEN[r].embleem;
  $('#rangNaam').textContent = rangNaam(rang);
  $('#score').textContent = s.score;
  $('#kopScore').textContent = s.score;
  const naam = (d.instellingen.naam || '').trim();
  $('#groet').textContent = naam ? `${naam}, jouw rang` : 'Jouw rang';
  if (rang >= RANGEN.length) $('#doel').textContent = 'Je versloeg iedereen. Jij bent een echte kampioen!';
  else {
    const t = s.trofee[rang] || 0;
    const volgende = rang + 1 < RANGEN.length ? RANGEN[rang + 1].naam : 'Kampioen';
    $('#doel').textContent = `Versla ${RANGEN[rang].bot} met 3 sterren en je wordt ${volgende}. Nog ${3 - t} te gaan.`;
  }
}

function toonTegenstander() {
  const b = RANGEN[keuze.bot];
  $('#botBeeld').src = b.botBeeld;
  $('#botNaam').textContent = b.bot;
  $('#botIntro').textContent = b.intro;
  let tr = $('#training');
  if (!tr) { tr = maak('a', 'trainingslink'); tr.id = 'training'; $('#botIntro').after(tr); }
  const les = TRAINING[keuze.bot];
  tr.href = `missie.html?m=${encodeURIComponent(les.pad)}`;
  tr.textContent = `Train eerst: ${les.titel}`;
  const sterkte = $('#sterkte');
  sterkte.replaceChildren();
  for (let st = 1; st <= 3; st++) {
    const k = maak('button', 'sterknop');
    k.type = 'button';
    const open = magSpelen(keuze.bot, st);
    k.disabled = !open;
    k.setAttribute('aria-pressed', String(st === keuze.ster));
    k.title = open ? `Sterkte ${st}` : 'Win eerst de vorige sterkte';
    for (let i = 0; i < 3; i++) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'ic' + (i < st ? ' aan' : ''));
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', 'assets/iconen.svg#ster');
      svg.appendChild(use); k.appendChild(svg);
    }
    const tr = s.trofee[keuze.bot] || 0;
    if (tr >= st) { const img = maak('img', 'mini'); img.src = TROFEE[st]; img.alt = TROFEENAAM[st]; k.appendChild(img); }
    k.addEventListener('click', () => { keuze = { bot: keuze.bot, ster: st }; toonTegenstander(); });
    sterkte.appendChild(k);
  }
  $('#speel').href = `potje.html?bot=${keuze.bot}&ster=${keuze.ster}`;
}

function toonLadder() {
  const ol = $('#ladder');
  ol.replaceChildren();
  RANGEN.forEach((b, i) => {
    const li = maak('li', 'trede');
    const open = i <= rang;
    if (!open) li.classList.add('dicht');
    if (i === Math.min(rang, RANGEN.length - 1)) li.classList.add('nu');
    if (i === keuze.bot) li.classList.add('gekozen');
    const knop = maak('button', 'tredeknop');
    knop.type = 'button';
    knop.disabled = !open;
    const em = maak('img', 'tembleem'); em.src = b.embleem; em.alt = '';
    const pt = maak('img', 'tportret'); pt.src = b.botBeeld; pt.alt = '';
    const nm = maak('span', 'tnaam', b.bot);
    const rg = maak('span', 'trang', b.naam);
    const bekers = maak('span', 'tbekers');
    const tr = s.trofee[i] || 0;
    for (let st = 1; st <= 3; st++) {
      const img = maak('img'); img.src = TROFEE[st]; img.alt = st <= tr ? `${TROFEENAAM[st]} gewonnen` : ''; if (st > tr) img.className = 'leeg';
      bekers.appendChild(img);
    }
    knop.append(em, pt, rg, nm, bekers);
    if (!open) { const slot = maak('span', 'slot'); slot.innerHTML = '<svg class="ic" aria-hidden="true"><use href="assets/iconen.svg#slot"/></svg>'; knop.appendChild(slot); knop.title = 'Versla eerst de tegenstander ervoor'; }
    knop.addEventListener('click', () => {
      const tr2 = s.trofee[i] || 0;
      keuze = { bot: i, ster: Math.min(3, tr2 + 1) };
      toonTegenstander(); toonLadder();
      $('#tegenstander').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    li.appendChild(knop);
    ol.appendChild(li);
  });
}

function toonKast() {
  const tel = [0, 0, 0, 0];
  for (const v of Object.values(s.trofee)) for (let st = 1; st <= v; st++) tel[st]++;
  const bekers = $('#bekers');
  bekers.replaceChildren();
  for (let st = 3; st >= 1; st--) {
    const f = maak('figure', 'beker' + (tel[st] ? '' : ' leeg'));
    const img = maak('img'); img.src = TROFEE[st]; img.alt = '';
    f.append(img, maak('figcaption', null, `${tel[st]} x ${TROFEENAAM[st]}`));
    bekers.appendChild(f);
  }
  $('#rPotjes').textContent = s.potjes;
  $('#rGewonnen').textContent = s.gewonnen;
  $('#rReeks').textContent = s.besteReeks;
  $('#rSnelst').textContent = s.snelsteMat ? `${s.snelsteMat} zetten` : 'nog niet';
}

toonRang();
toonTegenstander();
toonLadder();
toonKast();

// Spelletjes uit de lessen (content/spellen.json)
async function toonSpellen() {
  const vak = $('#spellenLijst');
  if (!vak) return;
  let lijst = [];
  try { lijst = (await (await fetch('content/spellen.json')).json()).spellen; } catch { return; }
  const mini = s.mini || {};
  for (const sp of lijst) {
    const a = maak('a', 'speltegel'); a.href = `spel.html?id=${encodeURIComponent(sp.id)}`;
    const img = maak('img'); img.src = sp.beeld; img.alt = '';
    if (sp.reserve) img.addEventListener('error', () => { img.src = sp.reserve; }, { once: true });
    const st = (mini[sp.id] && mini[sp.id].sterren) || 0;
    a.append(img, maak('strong', null, sp.titel), maak('span', 'les', sp.les), maak('span', 'ster', '★'.repeat(st) + '☆'.repeat(3 - st)));
    vak.appendChild(a);
  }
}
toonSpellen();
