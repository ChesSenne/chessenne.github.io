// ChesSenne: controlepagina. Toont per oefening uit het boek de foto naast het digitale bord.
// De foto's kies je zelf uit je map; ze worden alleen in deze browser getoond en nergens naartoe gestuurd.
import { Bord } from './bord.js';
import { Spel } from './regels.js';
import { initAlgemeen } from './algemeen.js';

const $ = (s) => document.querySelector(s);
const fotos = new Map(); // code (bv. 181516) -> blob-URL
let index = null;

function fotoCode(bron) {
  const m = /\((\d{6})\)/.exec(bron || '');
  return m ? m[1] : null;
}

async function laadMissie(pad) {
  const lijst = $('#lijst');
  lijst.textContent = 'Even laden...';
  let m;
  try { m = await (await fetch(`content/${pad}.json`)).json(); } catch { lijst.textContent = 'Deze missie kon niet geladen worden.'; return; }
  const items = [...m.blokken.flatMap((b) => b.items.map((it) => ({ ...it, blok: b.soort }))), ...((m.extra && m.extra.items) || []).map((it) => ({ ...it, blok: 'extra' }))];
  const uitBoek = items.filter((it) => fotoCode(it.bron));
  const twijfel = $('#alleenTwijfel').checked;
  const tonen = uitBoek.filter((it) => !twijfel || it.twijfel);
  lijst.innerHTML = '';
  if (!tonen.length) { lijst.textContent = twijfel ? 'Geen twijfelgevallen in deze missie.' : 'Deze missie heeft (nog) geen stellingen uit het boek.'; return; }
  for (const it of tonen) {
    const kaart = document.createElement('section'); kaart.className = 'kaart controleItem';
    const kop = document.createElement('div'); kop.className = 'controleKop';
    const code = document.createElement('strong'); code.textContent = it.id;
    const bron = document.createElement('span'); bron.className = 'info-klein'; bron.textContent = `${it.bron} | blok: ${it.blok}${it.twijfel ? ' | TWIJFEL' : ''}`;
    kop.append(code, bron);
    const opdracht = document.createElement('p'); opdracht.className = 'opdracht'; opdracht.textContent = it.opdracht || '';
    const vlak = document.createElement('div'); vlak.className = 'controleVlak';
    const bordHouder = document.createElement('div'); bordHouder.className = 'controleBord';
    const fotoHouder = document.createElement('div'); fotoHouder.className = 'controleFoto';
    vlak.append(bordHouder, fotoHouder);
    const fenRegel = document.createElement('code'); fenRegel.className = 'info-klein'; fenRegel.textContent = it.fen;
    kaart.append(kop, opdracht, vlak, fenRegel);
    lijst.appendChild(kaart);
    const bord = new Bord(bordHouder);
    bord.zetStelling(new Spel(it.fen).bord());
    if (it.markeer) for (const [soort, velden] of Object.entries(it.markeer)) bord.markeer(velden, soort);
    const c = fotoCode(it.bron);
    if (fotos.has(c)) {
      const a = document.createElement('a'); a.href = fotos.get(c); a.target = '_blank'; a.rel = 'noopener'; a.title = 'Tik om de foto groot te openen';
      const img = document.createElement('img'); img.src = fotos.get(c); img.alt = `Foto ${c}`;
      a.appendChild(img); fotoHouder.appendChild(a);
    } else {
      fotoHouder.textContent = `Foto ${c} nog niet gekozen.`;
    }
  }
}

async function start() {
  initAlgemeen();
  try { index = await (await fetch('content/index.json')).json(); } catch { index = { werelden: [] }; }
  const keuze = $('#missieKeuze');
  for (const w of index.werelden) for (const m of w.missies) {
    const o = document.createElement('option'); o.value = m.pad; o.textContent = `${w.naam}: ${m.titel}`; keuze.appendChild(o);
  }
  keuze.addEventListener('change', () => laadMissie(keuze.value));
  $('#alleenTwijfel').addEventListener('change', () => laadMissie(keuze.value));
  $('#fotoKnop').addEventListener('click', () => $('#fotos').click());
  $('#fotos').addEventListener('change', (e) => {
    for (const f of e.target.files) {
      const m = /(\d{6})(?:_\d+)?\.(jpe?g|png)$/i.exec(f.name);
      if (m) fotos.set(m[1], URL.createObjectURL(f));
    }
    $('#fotoStatus').textContent = `${fotos.size} foto's gekozen. Ze blijven alleen in deze browser.`;
    laadMissie(keuze.value);
  });
  if (keuze.value) laadMissie(keuze.value);
}

start();
