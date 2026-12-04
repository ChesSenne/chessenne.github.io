// ChesSenne: startpagina met de schaakkaart van de drie werelden.
import * as V from './voortgang.js';
import { laadStorm, zeg } from './storm.js';
import { initAlgemeen, toast } from './algemeen.js';

const $ = (s) => document.querySelector(s);
const ONTGRENDEL_DEEL = 0.6; // standaard: 60% van de sterren uit de vorige missie

async function start() {
  initAlgemeen();
  await laadStorm();
  zeg($('#ballon'), 'start');
  let index;
  try { index = await (await fetch('content/index.json')).json(); } catch { index = { werelden: [] }; }
  // missiegegevens laden om sterren en minimum te kennen
  for (const w of index.werelden) {
    for (const m of w.missies) {
      try {
        const d = await (await fetch(`content/${m.pad}.json`)).json();
        const verplicht = d.blokken.filter((b) => ['oefenen', 'mix'].includes(b.soort)).flatMap((b) => b.items);
        const alle = d.blokken.filter((b) => !['uitleg', 'samen'].includes(b.soort)).flatMap((b) => b.items);
        m.maxSterren = alle.length * 3; // inclusief bonus
        m.minSterren = d.minSterren ?? Math.ceil(verplicht.length * 3 * ONTGRENDEL_DEEL);
      } catch { m.maxSterren = 0; m.minSterren = 0; }
    }
  }
  teken(index);
  $('#bewaarKnop').addEventListener('click', () => V.exporteer());
  $('#laadKnop').addEventListener('click', () => $('#laadBestand').click());
  $('#laadBestand').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { await V.importeer(f); toast('Voortgang geladen!'); teken(index); }
    catch { toast('Dat bestand kon ik niet lezen.'); }
    e.target.value = '';
  });
}

function teken(index) {
  const d = V.laad();
  let totaalSterren = 0;
  const kaart = $('#kaart');
  kaart.innerHTML = '';
  let vorigeWereldKlaar = true;
  for (const w of index.werelden) {
    const sec = document.createElement('section');
    sec.className = 'wereld';
    const open = vorigeWereldKlaar && w.missies.length > 0;
    if (!open) sec.classList.add('dicht');
    const h = document.createElement('h2'); h.textContent = w.naam; sec.appendChild(h);
    const p = document.createElement('p'); p.className = 'sub'; p.textContent = w.sub; sec.appendChild(p);
    const balk = document.createElement('div'); balk.className = 'balk';
    const vul = document.createElement('div'); balk.appendChild(vul); sec.appendChild(balk);
    const ul = document.createElement('ul'); ul.className = 'missies';
    let vorigeOk = true, klaarAantal = 0;
    for (const m of w.missies) {
      const sterren = V.sterrenVan(m.id);
      totaalSterren += sterren;
      const klaar = d.missies[m.id] && d.missies[m.id].klaar;
      if (klaar && !m.demo) klaarAantal++;
      const li = document.createElement('li');
      if (open && vorigeOk) {
        const a = document.createElement('a');
        a.href = `missie.html?m=${encodeURIComponent(m.pad)}`;
        const t = document.createElement('span'); t.textContent = m.titel;
        const s = document.createElement('span'); s.className = 'ster'; s.textContent = `★ ${sterren}/${m.maxSterren}`;
        a.append(t, s); li.appendChild(a);
      } else {
        const s = document.createElement('div'); s.className = 'slot';
        s.textContent = `🔒 ${m.titel}`; li.appendChild(s);
      }
      ul.appendChild(li);
      vorigeOk = vorigeOk && klaar && sterren >= m.minSterren;
    }
    if (!w.missies.length) {
      const li = document.createElement('li');
      const s = document.createElement('div'); s.className = 'slot'; s.textContent = 'Binnenkort';
      li.appendChild(s); ul.appendChild(li);
    }
    const echte = w.missies.filter((m) => !m.demo).length; // de demomissie telt niet mee voor het veroveren
    vul.style.width = echte ? `${Math.round((klaarAantal / echte) * 100)}%` : '0%';
    sec.appendChild(ul);
    kaart.appendChild(sec);
    const wereldKlaar = echte > 0 && klaarAantal === echte;
    if (wereldKlaar && w.badge && V.geefBadge(w.badge)) toast(`${w.naam} veroverd!`);
    vorigeWereldKlaar = wereldKlaar;
  }
  $('#xp').textContent = `${d.xp} XP`;
  $('#cXp').textContent = d.xp;
  $('#cSterren').textContent = totaalSterren;
  $('#cDagen').textContent = d.dagen.length;
  $('#cBadges').textContent = d.badges.length;
}

start();
