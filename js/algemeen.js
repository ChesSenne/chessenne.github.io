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

export function toast(tekst) {
  let houder = document.querySelector('.toasts');
  if (!houder) { houder = document.createElement('div'); houder.className = 'toasts'; houder.setAttribute('role', 'status'); document.body.appendChild(houder); }
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = tekst;
  houder.appendChild(t);
  setTimeout(() => t.classList.add('weg'), 3200);
  setTimeout(() => t.remove(), 3800);
}

export function initAlgemeen() {
  pasInstellingenToe();
  vraagBlijvendeOpslag();
  const vs = document.querySelector('#volledig');
  if (vs) {
    const kan = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    if (!kan) vs.hidden = true;
    vs.addEventListener('click', () => {
      const d = document;
      if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      else { const e = d.documentElement; (e.requestFullscreen || e.webkitRequestFullscreen).call(e); }
    });
  }
  const gl = document.querySelector('#geluid');
  if (gl) {
    const zet = () => { const aan = instelling('geluid'); gl.textContent = aan ? '🔊' : '🔇'; gl.setAttribute('aria-label', aan ? 'Geluid uitzetten' : 'Geluid aanzetten'); };
    zet();
    gl.addEventListener('click', () => { instelling('geluid', !instelling('geluid')); zet(); });
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
