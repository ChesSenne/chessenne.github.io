// ChesSenne: zachte geluidjes (Web Audio, geen bestanden) en een kleine confettiregen.
import { instelling } from './voortgang.js';

let ctx = null;
function audio() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A(); }
  return ctx;
}

function toon(freq, start, duur, volume = 0.12, vorm = 'sine') {
  const a = audio(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = vorm; o.frequency.value = freq;
  g.gain.setValueAtTime(0, a.currentTime + start);
  g.gain.linearRampToValueAtTime(volume, a.currentTime + start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + duur);
  o.connect(g).connect(a.destination);
  o.start(a.currentTime + start); o.stop(a.currentTime + start + duur + 0.05);
}

export function geluid(soort) {
  if (!instelling('geluid')) return;
  if (soort === 'zet') toon(520, 0, 0.08, 0.06, 'triangle');
  if (soort === 'goed') { toon(660, 0, 0.15); toon(880, 0.12, 0.2); }
  if (soort === 'fout') toon(220, 0, 0.25, 0.08, 'triangle');
  if (soort === 'klaar') [523, 659, 784, 1047].forEach((f, i) => toon(f, i * 0.12, 0.3));
}

export function confetti() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.className = 'confetti';
  c.width = innerWidth; c.height = innerHeight;
  document.body.appendChild(c);
  const g = c.getContext('2d');
  const kleuren = ['#F28C28', '#1B3A8C', '#FFC93C', '#4CAF7A', '#E8505B'];
  const deeltjes = Array.from({ length: 140 }, () => ({
    x: Math.random() * c.width, y: -20 - Math.random() * c.height * 0.5,
    vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 3,
    r: 5 + Math.random() * 6, h: Math.random() * Math.PI, k: kleuren[Math.floor(Math.random() * kleuren.length)],
  }));
  const start = performance.now();
  const stap = (t) => {
    g.clearRect(0, 0, c.width, c.height);
    for (const d of deeltjes) {
      d.x += d.vx; d.y += d.vy; d.h += 0.1;
      g.fillStyle = d.k; g.save(); g.translate(d.x, d.y); g.rotate(d.h);
      g.fillRect(-d.r / 2, -d.r / 4, d.r, d.r / 2); g.restore();
    }
    if (t - start < 2600) requestAnimationFrame(stap); else c.remove();
  };
  requestAnimationFrame(stap);
}
