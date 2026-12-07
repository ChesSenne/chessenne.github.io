// ChesSenne: het Trainingskamp. Een avonturenkaart met de lessen als stations, in de stijl van de Speelhal.
import * as V from './voortgang.js';
import { laadStorm, zeg } from './storm.js';
import { initAlgemeen, toast } from './algemeen.js';
import { RANGEN, TRAINING } from './ladder.js';

const $ = (s) => document.querySelector(s);
const ONTGRENDEL_DEEL = 0.6; // standaard: 60% van de sterren uit oefenen en mix van de vorige missie
const maak = (tag, klas, tekst) => { const e = document.createElement(tag); if (klas) e.className = klas; if (tekst != null) e.textContent = tekst; return e; };
function svg(naam) {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true');
  const u = document.createElementNS(NS, 'use'); u.setAttribute('href', `assets/iconen.svg#${naam}`);
  s.appendChild(u); return s;
}
const toon = (d) => { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); };

async function start() {
  initAlgemeen();
  await laadStorm();
  const naam = V.instelling('naam');
  if (naam) $('#groet').textContent = `Hoi ${naam}, klaar voor je volgende les?`;
  zeg($('#ballon'), 'start');
  let index;
  try { index = await (await fetch('content/index.json')).json(); } catch { index = { werelden: [] }; }
  for (const w of index.werelden) {
    for (const m of w.missies) {
      try {
        const d = await (await fetch(`content/${m.pad}.json`)).json();
        const verplicht = d.blokken.filter((b) => ['oefenen', 'mix'].includes(b.soort)).flatMap((b) => b.items);
        const alle = d.blokken.filter((b) => !['uitleg', 'samen'].includes(b.soort)).flatMap((b) => b.items);
        m.heeftExtra = !!d.extra;
        m.toets = !!d.toets;
        m.maxSterren = alle.length * 3;
        m.minSterren = d.minSterren ?? Math.ceil(verplicht.length * 3 * ONTGRENDEL_DEEL);
      } catch { m.maxSterren = 0; m.minSterren = 0; }
    }
  }
  teken(index);
  $('#bewaarKnop').addEventListener('click', () => V.exporteer());
  $('#mkSluit').addEventListener('click', () => $('#missieKaart').close());
  $('#okDicht').addEventListener('click', () => $('#oorkonde').close());
  for (const d of [$('#missieKaart'), $('#oorkonde')]) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  if (location.hash === '#oorkondes') setTimeout(() => { const o = document.querySelector('.oorkondekaart.behaald'); if (o) o.click(); }, 600);
}

function teken(index) {
  const d = V.laad();
  let totaalSterren = 0, lessenKlaar = 0, volgende = null;
  const kaart = $('#kaart');
  kaart.replaceChildren();
  let vorigeWereldKlaar = true;
  const oorkondes = [];
  index.werelden.forEach((w, wi) => {
    const sec = maak('section', 'wereldvak');
    const open = vorigeWereldKlaar && w.missies.length > 0;
    if (!open) sec.classList.add('dicht');
    const kop = maak('div', 'wereldkop');
    const tekst = maak('div');
    tekst.append(maak('p', 'klein', `Wereld ${wi + 1}`), maak('h2', null, w.naam), maak('p', 'sub', w.sub));
    const voortgang = maak('div', 'wereldvoortgang');
    const balk = maak('div', 'wbalk'); const vul = maak('div'); balk.appendChild(vul);
    const pct = maak('strong');
    voortgang.append(pct, balk);
    kop.append(tekst, voortgang);
    sec.appendChild(kop);

    const pad = maak('ol', 'pad');
    let vorigeOk = true, klaarAantal = 0, vorigeTitel = '', wereldSterren = 0;
    w.missies.forEach((m, mi) => {
      const sterren = V.sterrenVan(m.id);
      totaalSterren += sterren; wereldSterren += sterren;
      const md = d.missies[m.id] || {};
      const klaar = !!md.klaar;
      if (klaar && !m.demo) { klaarAantal++; lessenKlaar++; }
      const vrijToegang = open && vorigeOk;
      const li = maak('li', 'station');
      if (m.toets) li.classList.add('eindbaas');
      const knop = maak('button', 'halte');
      knop.type = 'button';
      const deel = m.maxSterren ? sterren / m.maxSterren : 0;
      const drie = deel >= 0.85 ? 3 : deel >= 0.6 ? 2 : sterren > 0 ? 1 : 0;
      if (!vrijToegang) { li.classList.add('slot'); knop.appendChild(svg('slot')); }
      else if (klaar) { li.classList.add('klaar'); knop.appendChild(svg('vink')); }
      else {
        if (m.toets) { const img = maak('img'); img.src = 'assets/spel/trofee-goud.webp'; img.alt = ''; knop.appendChild(img); }
        else knop.appendChild(maak('span', null, String(mi + 1)));
        if (!volgende) { volgende = { m, href: `missie.html?m=${encodeURIComponent(m.pad)}` }; li.classList.add('nu'); }
      }
      knop.setAttribute('aria-label', `${m.titel}${vrijToegang ? '' : ' (nog op slot)'}`);
      const naam = maak('span', 'stnaam', m.titel);
      const st = maak('span', 'stster', vrijToegang ? '★'.repeat(drie) + '☆'.repeat(3 - drie) : '');
      li.append(knop, naam, st);
      const info = { m, mi, sterren, klaar, vrijToegang, vorigeTitel, md };
      knop.addEventListener('click', () => toonMissie(info));
      pad.appendChild(li);
      const vrij = !!(md.vrijgegeven || md.meester);
      vorigeOk = vorigeOk && (vrij || (klaar && sterren >= m.minSterren));
      vorigeTitel = m.titel;
    });
    if (!w.missies.length) {
      const li = maak('li', 'station slot binnenkort');
      const knop = maak('span', 'halte'); knop.appendChild(svg('slot'));
      li.append(knop, maak('span', 'stnaam', 'Wordt binnenkort gebouwd'));
      pad.appendChild(li);
    }
    sec.appendChild(pad);
    const echte = w.missies.filter((m) => !m.demo).length;
    const p = echte ? Math.round((klaarAantal / echte) * 100) : 0;
    vul.style.width = `${p}%`;
    pct.textContent = echte ? `${p}%` : '';
    kaart.appendChild(sec);
    const wereldKlaar = echte > 0 && klaarAantal === echte;
    if (wereldKlaar && w.badge && V.geefBadge(w.badge)) toast(`${w.naam} veroverd!`);
    oorkondes.push({ w, behaald: wereldKlaar || (w.badge && d.badges.includes(w.badge)), sterren: wereldSterren });
    vorigeWereldKlaar = wereldKlaar;
  });

  tekenOorkondes(oorkondes);

  const verder = $('#verder');
  if (volgende) {
    verder.href = volgende.href;
    $('#verderKnop').textContent = V.sterrenVan(volgende.m.id) ? `Verder: ${volgende.m.titel}` : `Begin: ${volgende.m.titel}`;
  } else {
    $('#verderKnop').textContent = 'Speel een les opnieuw';
    verder.href = '#kaart';
  }
  const dag = V.dagUitdaging(V.vandaag());
  const gedaan = Object.keys(dag.sterren).length;
  $('#dagTekst').textContent = gedaan >= 5 ? 'Uitdaging van vandaag: voltooid' : gedaan ? `Uitdaging van vandaag: ${gedaan} van 5` : 'Uitdaging van vandaag';
  $('#xp').textContent = d.xp;
  $('#cXp').textContent = d.xp;
  $('#cSterren').textContent = totaalSterren;
  $('#cDagen').textContent = d.dagen.length;
  $('#cKlaar').textContent = lessenKlaar;
}

// Klik op een station: een kaartje met alles over die les.
function toonMissie({ m, mi, sterren, klaar, vrijToegang, vorigeTitel, md }) {
  $('#mkNummer').textContent = m.toets ? 'Eindbaas van de wereld' : `Les ${mi + 1}`;
  $('#mkTitel').textContent = m.titel;
  $('#mkSterren').textContent = vrijToegang ? `★ ${sterren} van ${m.maxSterren} sterren` : '';
  $('#mkVul').style.width = m.maxSterren ? `${Math.round((sterren / m.maxSterren) * 100)}%` : '0%';
  const knoppen = $('#mkKnoppen'); knoppen.replaceChildren();
  if (!vrijToegang) {
    $('#mkTekst').textContent = vorigeTitel ? `Nog op slot. Speel eerst "${vorigeTitel}" en haal daar genoeg sterren.` : 'Nog op slot.';
  } else {
    $('#mkTekst').textContent = m.toets
      ? `Een oefening uit elke les. Haal ${m.minSterren} sterren en je verovert de wereld. Dan krijg je je oorkonde!`
      : klaar ? 'Deze les heb je al gehaald. Speel opnieuw voor meer sterren.' : 'Uitleg, samen doen en dan zelf oefenen.';
    const a = maak('a', 'knop speelknop'); a.href = `missie.html?m=${encodeURIComponent(m.pad)}`;
    a.append(svg('spelen'), maak('span', null, klaar ? 'Opnieuw spelen' : sterren ? 'Verder spelen' : 'Start'));
    knoppen.appendChild(a);
    if (m.heeftExtra) {
      const x = maak('a', 'knop mkextra'); x.href = `missie.html?m=${encodeURIComponent(m.pad)}&extra=1`;
      const e = md.extra || null;
      x.append(svg('ster'), maak('span', null, e ? `Extra oefenen (${e.opgelost} opgelost)` : 'Extra oefenen'));
      knoppen.appendChild(x);
    }
    const r = TRAINING.findIndex((t) => t.pad === m.pad);
    if (r >= 0) {
      const t = maak('a', 'knop mktraining'); t.href = 'index.html';
      const img = maak('img'); img.src = RANGEN[r].botBeeld; img.alt = '';
      t.append(img, maak('span', null, `Hiermee versla je ${RANGEN[r].bot}`));
      knoppen.appendChild(t);
    }
  }
  toon($('#missieKaart'));
}

// Oorkondes: in de app op te vragen, niet om te printen.
function tekenOorkondes(lijst) {
  const vak = $('#oorkondeLijst'); vak.replaceChildren();
  const naam = V.instelling('naam') || 'Jonge schaker';
  for (const o of lijst) {
    const k = maak('button', 'oorkondekaart'); k.type = 'button';
    const img = maak('img'); img.src = o.behaald ? 'assets/spel/trofee-goud.webp' : 'assets/spel/trofee-brons.webp'; img.alt = '';
    k.append(img, maak('strong', null, o.w.naam), maak('span', null, o.behaald ? 'Veroverd! Tik om je oorkonde te bekijken.' : 'Win de Kampioenstoets van deze wereld.'));
    if (o.behaald) {
      k.classList.add('behaald');
      k.addEventListener('click', () => {
        $('#okWereld').textContent = `${o.w.naam} veroverd`;
        $('#okNaam').textContent = naam;
        $('#okTekst').textContent = `heeft alle lessen van ${o.w.naam} gehaald en de Kampioenstoets gewonnen.`;
        $('#okSterren').textContent = `★ ${o.sterren} sterren verdiend`;
        toon($('#oorkonde'));
      });
    } else k.disabled = true;
    vak.appendChild(k);
  }
}

start();
