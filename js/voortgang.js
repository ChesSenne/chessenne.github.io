// ChesSenne: voortgang in localStorage, met bewaren en laden als bestand.
const SLEUTEL = 'chessenne.v1';

function leeg() {
  return { versie: 1, xp: 0, missies: {}, badges: [], dagen: [], opRij: 0, instellingen: { geluid: true } };
}

let data = null;

export function laad() {
  if (data) return data;
  try { data = JSON.parse(localStorage.getItem(SLEUTEL)) || leeg(); } catch { data = leeg(); }
  data = Object.assign(leeg(), data);
  return data;
}

export function bewaar() {
  try { localStorage.setItem(SLEUTEL, JSON.stringify(data)); } catch { /* privémodus of vol: stil negeren */ }
}

export function missie(id) {
  const d = laad();
  if (!d.missies[id]) d.missies[id] = { sterren: {}, fouten: {}, tijd: {}, gedaan: {}, klaar: false, laatst: null };
  if (!d.missies[id].gedaan) d.missies[id].gedaan = {};
  return d.missies[id];
}

// Geeft het aantal nieuw verdiende XP terug.
export function registreer(missieId, itemId, { sterren, fouten, seconden }) {
  const d = laad();
  const m = missie(missieId);
  const oud = m.sterren[itemId] || 0;
  let nieuwXp = 0;
  if (sterren > oud) { nieuwXp = (sterren - oud) * 10; m.sterren[itemId] = sterren; d.xp += nieuwXp; }
  m.gedaan[itemId] = true;
  m.fouten[itemId] = (m.fouten[itemId] || 0) + fouten;
  m.tijd[itemId] = (m.tijd[itemId] || 0) + Math.round(seconden);
  m.laatst = new Date().toISOString();
  if (sterren > 0) d.opRij = fouten === 0 && sterren === 3 ? d.opRij + 1 : 0; // enkel echte oefeningen tellen
  markeerDag();
  bewaar();
  return nieuwXp;
}

export function sterrenVan(missieId) {
  const m = laad().missies[missieId];
  return m ? Object.values(m.sterren).reduce((a, b) => a + b, 0) : 0;
}

export function markeerKlaar(missieId) { missie(missieId).klaar = true; bewaar(); }

// Milde dagreeks: we tellen gewoon het aantal dagen dat je oefende. Een gemiste dag kost niets.
export function markeerDag() {
  const d = laad();
  const vandaag = new Date().toISOString().slice(0, 10);
  if (!d.dagen.includes(vandaag)) d.dagen.push(vandaag);
}

export function geefBadge(id) {
  const d = laad();
  if (d.badges.includes(id)) return false;
  d.badges.push(id); bewaar();
  return true;
}

export function instelling(naam, waarde) {
  const d = laad();
  if (waarde !== undefined) { d.instellingen[naam] = waarde; bewaar(); }
  return d.instellingen[naam];
}

export function exporteer() {
  const blob = new Blob([JSON.stringify(laad(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `chessenne-voortgang-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function importeer(bestand) {
  return new Promise((ok, nok) => {
    const r = new FileReader();
    r.onload = () => {
      try {
        const nieuw = JSON.parse(r.result);
        if (!nieuw || typeof nieuw !== 'object' || !nieuw.missies) throw new Error('Geen ChesSenne-bestand');
        data = Object.assign(leeg(), nieuw);
        bewaar(); ok(data);
      } catch (e) { nok(e); }
    };
    r.onerror = () => nok(r.error);
    r.readAsText(bestand);
  });
}
