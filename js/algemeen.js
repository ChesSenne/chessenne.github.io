// ChesSenne: gedeelde dingen voor alle pagina's (volledig scherm, geluid, meldingen, offline).
import { instelling, vraagBlijvendeOpslag } from './voortgang.js';

// Lettertype en lettergrootte uit de instellingen toepassen.
export function pasInstellingenToe() {
  const html = document.documentElement;
  html.dataset.lettertype = instelling('lettertype') || 'standaard';
  const g = Number(instelling('grootte')) || 100;
  html.style.fontSize = `${Math.round(20 * g / 100)}px`;
}

export const BADGES = {
  'eerste-mat': 'Eerste mat',
  'tien-op-rij': '10 op rij zonder fout',
  'eerste-drie-sterren': 'Eerste 3 sterren',
  'pionnenkamp': 'Pionnenkamp veroverd',
  'ridderburcht': 'Ridderburcht veroverd',
  'koningstoren': 'Koningstoren veroverd',
};

export function toast(tekst, actie) {
  let houder = document.querySelector('.toasts');
  if (!houder) { houder = document.createElement('div'); houder.className = 'toasts'; houder.setAttribute('role', 'status'); document.body.appendChild(houder); }
  const t = document.createElement('div');
  t.className = 'toast';
  const s = document.createElement('span'); s.textContent = tekst; t.appendChild(s);
  if (actie) {
    const b = document.createElement('button'); b.textContent = actie.label;
    b.addEventListener('click', actie.doe); t.appendChild(b);
    houder.appendChild(t);
    return; // blijft staan tot er geklikt wordt
  }
  houder.appendChild(t);
  setTimeout(() => t.classList.add('weg'), 3200);
  setTimeout(() => t.remove(), 3800);
}

export function icoon(el, naam) {
  const use = el.querySelector('use');
  if (use) use.setAttribute('href', `assets/iconen.svg#${naam}`);
}

export function wisselVolledigScherm() {
  const d = document;
  if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  else { const e = d.documentElement; const f = e.requestFullscreen || e.webkitRequestFullscreen; if (f) f.call(e); }
}

// Installeren als app (Chrome, Edge, Android). Safari toont dit niet: daar staat uitleg op de instellingenpagina.
export let installeerVraag = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installeerVraag = e;
  document.dispatchEvent(new CustomEvent('kan-installeren'));
});

export function initAlgemeen() {
  pasInstellingenToe();
  vraagBlijvendeOpslag();
  const vs = document.querySelector('#volledig');
  if (vs) {
    const kan = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    if (!kan) vs.hidden = true;
    vs.addEventListener('click', wisselVolledigScherm);
  }
  const gl = document.querySelector('#geluid');
  if (gl) {
    const zet = () => { const aan = instelling('geluid'); icoon(gl, aan ? 'geluid-aan' : 'geluid-uit'); gl.setAttribute('aria-label', aan ? 'Geluid uitzetten' : 'Geluid aanzetten'); };
    zet();
    gl.addEventListener('click', () => { instelling('geluid', !instelling('geluid')); zet(); });
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    const hadBeheerder = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => {});
    // Nieuwe versie geïnstalleerd: vriendelijk melden in plaats van stil een oude versie te tonen.
    let gemeld = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadBeheerder || gemeld) return;
      gemeld = true;
      toast('Er is een nieuwe versie van ChesSenne.', { label: 'Vernieuwen', doe: () => location.reload() });
    });
  }
}
