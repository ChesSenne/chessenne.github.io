// ChesSenne: eigen SVG-schaakbord met klikken, slepen, pijlen, gekleurde velden en animaties.
const NS = 'http://www.w3.org/2000/svg';
const FILES = 'abcdefgh';
const SQ = 100; // grootte van één veld in SVG-eenheden

export function veldNaarXY(veld, wit = true) {
  const f = FILES.indexOf(veld[0]);
  const r = parseInt(veld[1], 10) - 1;
  return wit ? { x: f * SQ, y: (7 - r) * SQ } : { x: (7 - f) * SQ, y: r * SQ };
}

// a1 is een donker veld, h1 een licht veld.
function isLicht(veld) {
  return (FILES.indexOf(veld[0]) + parseInt(veld[1], 10)) % 2 === 0;
}

function el(naam, attrs = {}, ouder) {
  const e = document.createElementNS(NS, naam);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (ouder) ouder.appendChild(e);
  return e;
}

export class Bord {
  constructor(houder, opties = {}) {
    this.houder = houder;
    this.wit = opties.orientatie !== 'b';
    this.stukkenPad = opties.stukkenPad || 'assets/stukken/';
    this.modus = 'geen';            // 'zet' | 'klik' | 'geen'
    this.kleurAanZet = 'w';
    this.opZet = null;              // async (van, naar) => bool
    this.opKlik = null;             // (veld) => void
    this.geefZetten = null;         // (veld) => [doelvelden], voor stippen
    this.toonStippen = false;
    this.geselecteerd = null;
    this.stukken = new Map();       // veld -> {type, kleur, el}
    this.bezig = false;
    this.bouw();
  }

  bouw() {
    this.svg = el('svg', { viewBox: '0 0 800 800', class: 'bord-svg', role: 'img', 'aria-label': 'Schaakbord' });
    this.lVelden = el('g', {}, this.svg);
    this.lMarkering = el('g', {}, this.svg);
    this.lCoord = el('g', { class: 'coord' }, this.svg);
    this.lStukken = el('g', {}, this.svg);
    this.lPijlen = el('g', { 'pointer-events': 'none' }, this.svg);
    this.lSleep = el('g', { 'pointer-events': 'none' }, this.svg);
    const defs = el('defs', {}, this.svg);
    for (const [id, kleur] of [['pijl-blauw', 'var(--pijl-blauw)'], ['pijl-groen', 'var(--pijl-groen)'], ['pijl-oranje', 'var(--pijl-oranje)'], ['pijl-rood', 'var(--pijl-rood)']]) {
      const m = el('marker', { id, viewBox: '0 0 10 10', refX: '5', refY: '5', markerWidth: '3.2', markerHeight: '3.2', orient: 'auto-start-reverse' }, defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', fill: kleur }, m);
    }
    this.veldEl = {};
    for (let r = 1; r <= 8; r++) {
      for (let f = 0; f < 8; f++) {
        const veld = FILES[f] + r;
        const { x, y } = veldNaarXY(veld, this.wit);
        this.veldEl[veld] = el('rect', { x, y, width: SQ, height: SQ, class: isLicht(veld) ? 'veld licht' : 'veld donker', 'data-veld': veld }, this.lVelden);
      }
    }
    // Coördinaten: letters op de onderste rij, cijfers in de linkerkolom, altijd in contrastkleur.
    for (let i = 0; i < 8; i++) {
      const onder = this.wit ? FILES[i] + '1' : FILES[7 - i] + '8';
      const links = this.wit ? 'a' + (8 - i) : 'h' + (i + 1);
      const tf = el('text', { x: i * SQ + SQ - 7, y: 800 - 8, 'text-anchor': 'end', class: isLicht(onder) ? 'c-op-licht' : 'c-op-donker' }, this.lCoord);
      tf.textContent = onder[0];
      const tr = el('text', { x: 7, y: i * SQ + 24, class: isLicht(links) ? 'c-op-licht' : 'c-op-donker' }, this.lCoord);
      tr.textContent = links[1];
    }
    this.houder.innerHTML = '';
    this.houder.appendChild(this.svg);
    this.svg.addEventListener('pointerdown', (e) => this.pointerDown(e));
    this.svg.addEventListener('pointermove', (e) => this.pointerMove(e));
    this.svg.addEventListener('pointerup', (e) => this.pointerUp(e));
    this.svg.addEventListener('pointercancel', () => this.stopSlepen(true));
  }

  // ---------- stelling ----------
  zetStelling(bordMatrix) {
    // bordMatrix: chess.js board(): [rij8..rij1][a..h] -> {type, color, square} of null
    this.lStukken.innerHTML = '';
    this.stukken.clear();
    for (const rij of bordMatrix) for (const s of rij) if (s) this.plaatsStuk(s.square, s.type, s.color);
    this.deselecteer();
  }

  plaatsStuk(veld, type, kleur) {
    const { x, y } = veldNaarXY(veld, this.wit);
    const img = el('image', { href: `${this.stukkenPad}${kleur}${type.toUpperCase()}.svg`, x: x + 4, y: y + 4, width: SQ - 8, height: SQ - 8, class: 'stuk' }, this.lStukken);
    this.stukken.set(veld, { type, kleur, el: img });
  }

  // ---------- markeringen ----------
  wisMarkeringen() { this.lMarkering.innerHTML = ''; }

  markeer(velden, soort = 'groen') {
    for (const v of velden) {
      const { x, y } = veldNaarXY(v, this.wit);
      el('rect', { x, y, width: SQ, height: SQ, class: `mark mark-${soort}` }, this.lMarkering);
    }
  }

  stippen(velden) {
    for (const v of velden) {
      const { x, y } = veldNaarXY(v, this.wit);
      const bezet = this.stukken.has(v);
      if (bezet) el('circle', { cx: x + 50, cy: y + 50, r: 44, class: 'stip-ring' }, this.lMarkering);
      else el('circle', { cx: x + 50, cy: y + 50, r: 14, class: 'stip' }, this.lMarkering);
    }
  }

  wisPijlen() { this.lPijlen.innerHTML = ''; }

  pijlen(lijst) {
    // lijst: [[van, naar, kleur?], ...]
    for (const [van, naar, kleur = 'blauw'] of lijst) {
      const a = veldNaarXY(van, this.wit), b = veldNaarXY(naar, this.wit);
      const x1 = a.x + 50, y1 = a.y + 50, x2 = b.x + 50, y2 = b.y + 50;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const kort = 28, begin = 34; // pijl start aan de rand van het stuk, niet erbovenop
      const dx = (x2 - x1) / len, dy = (y2 - y1) / len;
      el('line', { x1: x1 + dx * begin, y1: y1 + dy * begin, x2: x2 - dx * kort, y2: y2 - dy * kort, class: `pijl pijl-${kleur}`, 'marker-end': `url(#pijl-${kleur})` }, this.lPijlen);
    }
  }

  flits(veld, soort = 'rood') {
    const { x, y } = veldNaarXY(veld, this.wit);
    const r = el('rect', { x, y, width: SQ, height: SQ, class: `flits flits-${soort}` }, this.lPijlen);
    setTimeout(() => r.remove(), 700);
  }

  // ---------- animatie ----------
  animeer(van, naar, duur = 450) {
    return new Promise((klaar) => {
      const stuk = this.stukken.get(van);
      if (!stuk) return klaar();
      const a = veldNaarXY(van, this.wit), b = veldNaarXY(naar, this.wit);
      const start = performance.now();
      const reduceer = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const d = reduceer ? 1 : duur;
      this.lStukken.appendChild(stuk.el); // bovenaan tekenen
      const stap = (t) => {
        const p = Math.min(1, (t - start) / d);
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        stuk.el.setAttribute('x', a.x + 4 + (b.x - a.x) * e);
        stuk.el.setAttribute('y', a.y + 4 + (b.y - a.y) * e);
        if (p < 1) requestAnimationFrame(stap); else klaar();
      };
      requestAnimationFrame(stap);
    });
  }

  // ---------- invoer ----------
  veldUitEvent(e) {
    const pt = this.svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(this.svg.getScreenCTM().inverse());
    if (p.x < 0 || p.y < 0 || p.x >= 800 || p.y >= 800) return null;
    let f = Math.floor(p.x / SQ), r = 7 - Math.floor(p.y / SQ);
    if (!this.wit) { f = 7 - f; r = 7 - r; }
    return { veld: FILES[f] + (r + 1), x: p.x, y: p.y };
  }

  selecteer(veld) {
    this.deselecteer();
    this.geselecteerd = veld;
    const { x, y } = veldNaarXY(veld, this.wit);
    this.selEl = el('rect', { x, y, width: SQ, height: SQ, class: 'mark mark-selectie' }, this.lMarkering);
    if (this.toonStippen && this.geefZetten) {
      this.stipGroep = el('g', {}, this.lMarkering);
      const tmp = this.lMarkering; this.lMarkering = this.stipGroep;
      this.stippen(this.geefZetten(veld));
      this.lMarkering = tmp;
    }
  }

  deselecteer() {
    this.geselecteerd = null;
    if (this.selEl) { this.selEl.remove(); this.selEl = null; }
    if (this.stipGroep) { this.stipGroep.remove(); this.stipGroep = null; }
  }

  eigenStuk(veld) {
    const s = this.stukken.get(veld);
    return s && s.kleur === this.kleurAanZet;
  }

  pointerDown(e) {
    if (this.bezig) return;
    const h = this.veldUitEvent(e);
    if (!h) return;
    if (this.modus === 'klik') { if (this.opKlik) this.opKlik(h.veld); return; }
    if (this.modus !== 'zet') return;
    if (this.eigenStuk(h.veld)) {
      if (this.geselecteerd === h.veld) { this.deselecteer(); return; }
      this.selecteer(h.veld);
      const stuk = this.stukken.get(h.veld);
      this.sleep = { van: h.veld, stuk, startX: h.x, startY: h.y, beweegt: false };
      this.svg.setPointerCapture(e.pointerId);
      e.preventDefault();
    } else if (this.geselecteerd) {
      const van = this.geselecteerd;
      this.deselecteer();
      this.sleepZet = false;
      this.probeer(van, h.veld);
    }
  }

  pointerMove(e) {
    if (!this.sleep) return;
    const h = this.veldUitEvent(e) || { x: e.offsetX, y: e.offsetY };
    if (!this.sleep.beweegt && Math.hypot(h.x - this.sleep.startX, h.y - this.sleep.startY) > 12) {
      this.sleep.beweegt = true;
      this.sleep.stuk.el.style.opacity = '0.35';
      this.sleep.kloon = this.sleep.stuk.el.cloneNode();
      this.sleep.kloon.style.opacity = '1';
      this.sleep.kloon.setAttribute('width', SQ * 1.1);
      this.sleep.kloon.setAttribute('height', SQ * 1.1);
      this.lSleep.appendChild(this.sleep.kloon);
    }
    if (this.sleep.beweegt && h.x != null) {
      this.sleep.kloon.setAttribute('x', h.x - SQ * 0.55);
      this.sleep.kloon.setAttribute('y', h.y - SQ * 0.6);
    }
  }

  pointerUp(e) {
    if (!this.sleep) return;
    const s = this.sleep;
    const h = this.veldUitEvent(e);
    this.stopSlepen(false);
    if (s.beweegt) {
      this.deselecteer();
      if (h && h.veld !== s.van) { this.sleepZet = true; this.probeer(s.van, h.veld); }
    }
  }

  stopSlepen() {
    if (!this.sleep) return;
    if (this.sleep.kloon) this.sleep.kloon.remove();
    this.sleep.stuk.el.style.opacity = '';
    this.sleep = null;
  }

  async probeer(van, naar) {
    if (!this.opZet || this.bezig) return;
    this.bezig = true;
    try { await this.opZet(van, naar); } finally { this.bezig = false; }
  }
}
