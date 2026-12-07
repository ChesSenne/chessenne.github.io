// ChesSenne: kies zelf het stuk als je pion de overkant haalt.
const NAMEN = { q: 'Dame', r: 'Toren', b: 'Loper', n: 'Paard' };

export function kiesPromotie(kleur = 'w') {
  return new Promise((ok) => {
    const d = document.createElement('dialog');
    d.className = 'promotie';
    const kop = document.createElement('p');
    kop.className = 'promotiekop';
    kop.textContent = 'Je pion is aan de overkant! Waarin promoveert hij?';
    d.appendChild(kop);
    const rij = document.createElement('div');
    rij.className = 'promotierij';
    for (const t of ['q', 'r', 'b', 'n']) {
      const k = document.createElement('button');
      k.type = 'button';
      k.className = 'promotieknop';
      const img = document.createElement('img');
      img.src = `assets/stukken/${kleur}${t.toUpperCase()}.svg`;
      img.alt = '';
      const s = document.createElement('span');
      s.textContent = NAMEN[t];
      k.append(img, s);
      k.addEventListener('click', () => { d.close(); d.remove(); ok(t); });
      rij.appendChild(k);
    }
    d.appendChild(rij);
    d.addEventListener('cancel', (e) => e.preventDefault());
    document.body.appendChild(d);
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    rij.firstChild.focus();
  });
}

export const isPromotie = (stuk, naar) => !!stuk && stuk.type === 'p' && (naar[1] === '8' || naar[1] === '1');
