// ChesSenne: instellingenpagina (naam, lettertype, grootte, geluid, voortgang overzetten).
import * as V from './voortgang.js';
import { initAlgemeen, pasInstellingenToe } from './algemeen.js';
import * as A from './algemeen.js';

const $ = (s) => document.querySelector(s);
let teImporteren = null;

function melding(tekst, soort = 'goed') {
  const m = $('#melding');
  m.textContent = tekst; m.className = `melding ${soort}`;
}

function keuzeGroep(id, naam, naarWaarde = (v) => v, vanWaarde = (v) => String(v)) {
  const groep = $(id);
  const zet = () => {
    const huidig = vanWaarde(V.instelling(naam));
    groep.querySelectorAll('.keuzeknop').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.waarde === huidig)));
  };
  groep.addEventListener('click', (e) => {
    const b = e.target.closest('.keuzeknop'); if (!b) return;
    V.instelling(naam, naarWaarde(b.dataset.waarde));
    pasInstellingenToe(); zet();
  });
  zet();
}

function toonStatus() {
  const d = V.laad();
  const sterren = Object.values(d.missies).reduce((s, m) => s + Object.values(m.sterren).reduce((a, b) => a + b, 0), 0);
  const wanneer = d.bijgewerkt ? new Date(d.bijgewerkt).toLocaleString('nl-BE', { dateStyle: 'medium', timeStyle: 'short' }) : 'nog niet';
  const opslag = V.opslagWerkt() ? '' : ' Let op: deze browser bewaart niets (privévenster?). Bewaar je voortgang als bestand.';
  $('#status').textContent = `Op dit toestel: ${d.xp} XP, ${sterren} sterren, ${d.badges.length} ${d.badges.length === 1 ? 'badge' : 'badges'}. Laatst bewaard: ${wanneer}.${opslag}`;
}

function vraagImport(ander) {
  teImporteren = ander;
  const sterren = Object.values(ander.missies).reduce((s, m) => s + Object.values(m.sterren || {}).reduce((a, b) => a + b, 0), 0);
  $('#importInfo').textContent = `Gevonden: ${sterren} sterren en ${(ander.badges || []).length} ${(ander.badges || []).length === 1 ? 'badge' : 'badges'}. Wat wil je doen?`;
  $('#importKeuze').hidden = false;
  $('#importKeuze').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function toonLessen() {
  const ul = $('#lessen');
  let index;
  try { index = await (await fetch('content/index.json')).json(); } catch { return; }
  const teken = () => {
    ul.innerHTML = '';
    const d = V.laad();
    for (const w of index.werelden) {
      if (!w.missies.length) continue;
      const kop = document.createElement('li'); kop.className = 'lessenKop'; kop.textContent = w.naam; ul.appendChild(kop);
      for (const m of w.missies) {
        const li = document.createElement('li'); li.className = 'les';
        const mm = d.missies[m.id] || {};
        const t = document.createElement('span'); t.textContent = m.titel;
        const st = document.createElement('small');
        st.textContent = mm.vrijgegeven ? 'Aangeduid als gekend' : mm.klaar ? 'Voltooid' : 'Nog niet voltooid';
        const tekst = document.createElement('div'); tekst.append(t, st);
        const b = document.createElement('button');
        b.className = 'knop' + (mm.vrijgegeven ? '' : ' hoofd');
        b.textContent = mm.vrijgegeven ? 'Ongedaan maken' : 'Deze les ken ik al';
        b.addEventListener('click', () => { V.zetVrijgegeven(m.id, !mm.vrijgegeven); teken(); toonStatus(); });
        li.append(tekst, b); ul.appendChild(li);
      }
    }
  };
  teken();
}

function start() {
  initAlgemeen();
  toonLessen();

  const naam = $('#naam');
  naam.value = V.instelling('naam') || '';
  naam.addEventListener('input', () => V.instelling('naam', naam.value.trim().slice(0, 20)));

  keuzeGroep('#lettertype', 'lettertype');
  keuzeGroep('#grootte', 'grootte', (v) => Number(v));
  keuzeGroep('#geluidKeuze', 'geluid', (v) => v === 'aan', (v) => (v ? 'aan' : 'uit'));

  toonStatus();

  // Installeerknop verschijnt alleen als de browser het aanbiedt (Chrome, Edge, Android)
  const toonInstalleer = () => { $('#installeerRij').hidden = !A.installeerVraag; };
  document.addEventListener('kan-installeren', toonInstalleer);
  toonInstalleer();
  $('#installeer').addEventListener('click', async () => {
    const v = A.installeerVraag; if (!v) return;
    v.prompt();
    try { const r = await v.userChoice; if (r.outcome === 'accepted') { $('#installeerRij').hidden = true; } } catch { /* niets */ }
  });

  $('#bewaarBestand').addEventListener('click', () => { V.exporteer(); melding('Bestand gemaakt. Kijk bij je downloads.'); });

  $('#kiesBestand').addEventListener('click', () => $('#bestand').click());
  $('#bestand').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { vraagImport(await V.leesBestand(f)); melding(''); }
    catch { melding('Dat bestand kon ik niet lezen. Is het een ChesSenne-bestand?', 'fout'); }
    e.target.value = '';
  });

  $('#maakCode').addEventListener('click', () => {
    $('#code').value = V.maakCode();
    $('#kopieerCode').hidden = false;
    $('#code').select();
    melding('Code gemaakt. Kopieer hem en stuur hem naar het andere toestel.');
  });
  $('#kopieerCode').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#code').value); melding('Gekopieerd!'); }
    catch { $('#code').select(); melding('Kopiëren lukte niet automatisch. De code is geselecteerd: kopieer hem zelf.', 'fout'); }
  });
  $('#leesCodeKnop').addEventListener('click', () => {
    try { vraagImport(V.leesCode($('#code').value)); melding(''); }
    catch { melding('Deze code klopt niet. Plak de volledige code die begint met CS1:', 'fout'); }
  });

  const klaar = (tekst) => { $('#importKeuze').hidden = true; teImporteren = null; toonStatus(); melding(tekst); };
  $('#doeSamen').addEventListener('click', () => { if (teImporteren) { V.samenvoegen(teImporteren); klaar('Samengevoegd! Je beste resultaten staan nu op dit toestel.'); } });
  $('#doeVervang').addEventListener('click', () => { if (teImporteren) { V.vervang(teImporteren); klaar('Voortgang vervangen.'); } });
  $('#doeAnnuleer').addEventListener('click', () => klaar(''));

  $('#wis').addEventListener('click', () => { $('#wisBevestig').hidden = false; });
  $('#wisNee').addEventListener('click', () => { $('#wisBevestig').hidden = true; });
  $('#wisJa').addEventListener('click', () => { V.wisAlles(); $('#wisBevestig').hidden = true; toonStatus(); melding('Alles gewist. Je kan opnieuw beginnen.'); });
}

start();
