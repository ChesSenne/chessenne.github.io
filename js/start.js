// ChesSenne: startpagina met de schaakkaart van de drie werelden.
import * as V from './voortgang.js';
import { laadStorm, zeg, zin } from './storm.js';
import { initAlgemeen, toast } from './algemeen.js';
import { RANGEN, TRAINING } from './ladder.js';

const $ = (s) => document.querySelector(s);
const ONTGRENDEL_DEEL = 0.6; // standaard: 60% van de sterren uit oefenen en mix van de vorige missie

function svg(naam) {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true');
  const u = document.createElementNS(NS, 'use'); u.setAttribute('href', `assets/iconen.svg#${naam}`);
  s.appendChild(u); return s;
}

async function start() {
  initAlgemeen();
  await laadStorm();
  const naam = V.instelling('naam');
  if (naam) $('#groet').textContent = `Hoi ${naam}, klaar voor je volgende zet?`;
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
        m.maxSterren = alle.length * 3;
        m.minSterren = d.minSterren ?? Math.ceil(verplicht.length * 3 * ONTGRENDEL_DEEL);
      } catch { m.maxSterren = 0; m.minSterren = 0; }
    }
  }
  teken(index);
  $('#bewaarKnop').addEventListener('click', () => V.exporteer());
}

function teken(index) {
  const d = V.laad();
  let totaalSterren = 0, volgende = null;
  const kaart = $('#kaart');
  kaart.innerHTML = '';
  let vorigeWereldKlaar = true;
  index.werelden.forEach((w, wi) => {
    const sec = document.createElement('section');
    sec.className = 'wereld';
    const open = vorigeWereldKlaar && w.missies.length > 0;
    if (!open) sec.classList.add('dicht');
    const nr = document.createElement('span'); nr.className = 'nummer'; nr.textContent = `Wereld ${wi + 1}`;
    const h = document.createElement('h3'); h.textContent = w.naam;
    const p = document.createElement('p'); p.className = 'sub'; p.textContent = w.sub;
    const balk = document.createElement('div'); balk.className = 'balk';
    const vul = document.createElement('div'); balk.appendChild(vul);
    sec.append(nr, h, p, balk);
    const ul = document.createElement('ul'); ul.className = 'missies';
    let vorigeOk = true, klaarAantal = 0;
    w.missies.forEach((m, mi) => {
      const sterren = V.sterrenVan(m.id);
      totaalSterren += sterren;
      const klaar = !!(d.missies[m.id] && d.missies[m.id].klaar);
      if (klaar && !m.demo) klaarAantal++;
      const li = document.createElement('li');
      const status = document.createElement('span'); status.className = 'status';
      const titel = document.createElement('span'); titel.textContent = m.titel;
      if (open && vorigeOk) {
        const a = document.createElement('a');
        a.href = `missie.html?m=${encodeURIComponent(m.pad)}`;
        if (klaar) { status.classList.add('klaar'); status.appendChild(svg('vink')); }
        else { status.textContent = String(mi + 1); if (!volgende) volgende = { m, a: a.href }; }
        const s = document.createElement('span'); s.className = 'ster';
        s.append(svg('ster'), document.createTextNode(`${sterren}/${m.maxSterren}`));
        a.append(status, titel, s); li.appendChild(a);
        const r = TRAINING.findIndex((t) => t.pad === m.pad);
        if (r >= 0) {
          const t = document.createElement('a'); t.className = 'trainingvoor';
          t.href = `potje.html?bot=${r}&ster=1`;
          const em = document.createElement('img'); em.src = RANGEN[r].botBeeld; em.alt = '';
          t.append(em, document.createTextNode(`Training voor ${RANGEN[r].bot}`));
          li.appendChild(t);
        }
        if (m.heeftExtra) {
          const x = document.createElement('a'); x.className = 'oefenbak';
          x.href = `missie.html?m=${encodeURIComponent(m.pad)}&extra=1`;
          const e = (d.missies[m.id] && d.missies[m.id].extra) || null;
          x.textContent = e ? `Extra oefenen (${e.opgelost} opgelost)` : 'Extra oefenen';
          li.appendChild(x);
        }
      } else {
        const s = document.createElement('div'); s.className = 'slot';
        status.appendChild(svg('slot'));
        s.append(status, titel, document.createElement('span'));
        li.appendChild(s);
      }
      ul.appendChild(li);
      const vrij = !!(d.missies[m.id] && (d.missies[m.id].vrijgegeven || d.missies[m.id].meester));
      vorigeOk = vorigeOk && (vrij || (klaar && sterren >= m.minSterren));
    });
    if (!w.missies.length) {
      const li = document.createElement('li');
      const s = document.createElement('div'); s.className = 'slot';
      const status = document.createElement('span'); status.className = 'status'; status.appendChild(svg('slot'));
      const t = document.createElement('span'); t.textContent = 'Wordt binnenkort gebouwd';
      s.append(status, t, document.createElement('span'));
      li.appendChild(s); ul.appendChild(li);
    }
    const echte = w.missies.filter((m) => !m.demo).length; // de demomissie telt niet mee voor het veroveren
    vul.style.width = echte ? `${Math.round((klaarAantal / echte) * 100)}%` : '0%';
    sec.appendChild(ul);
    kaart.appendChild(sec);
    const wereldKlaar = echte > 0 && klaarAantal === echte;
    if (wereldKlaar && w.badge && V.geefBadge(w.badge)) toast(`${w.naam} veroverd!`);
    vorigeWereldKlaar = wereldKlaar;
  });
  // Grote knop: verder met de eerste missie die nog niet klaar is
  const verder = $('#verder');
  if (volgende) {
    verder.href = volgende.a;
    $('#verderKnop').textContent = V.sterrenVan(volgende.m.id) ? `Verder: ${volgende.m.titel}` : `Begin: ${volgende.m.titel}`;
  } else {
    $('#verderKnop').textContent = 'Speel een missie opnieuw';
    verder.href = '#kaart';
  }
  const dag = V.dagUitdaging(V.vandaag());
  const gedaan = Object.keys(dag.sterren).length;
  $('#dagTekst').textContent = gedaan >= 5 ? 'Uitdaging van vandaag: voltooid' : gedaan ? `Uitdaging van vandaag: ${gedaan} van 5` : 'Uitdaging van vandaag';
  $('#xp').textContent = d.xp;
  $('#cXp').textContent = d.xp;
  $('#cSterren').textContent = totaalSterren;
  $('#cDagen').textContent = d.dagen.length;
  $('#cBadges').textContent = d.badges.length;
}

start();
