// ChesSenne: voortgang in localStorage, met bewaren en laden als bestand.
const SLEUTEL = 'chessenne.v1';

const STANDAARD_INSTELLINGEN = { geluid: true, lettertype: 'standaard', grootte: 100, naam: '' };

function leegSpel() {
  return { score: 400, trofee: {}, potjes: 0, gewonnen: 0, remise: 0, reeks: 0, besteReeks: 0, snelsteMat: 0, geschiedenis: [], mini: {} };
}

function leeg() {
  return { versie: 1, xp: 0, missies: {}, badges: [], dagen: [], opRij: 0, spel: leegSpel(), instellingen: { ...STANDAARD_INSTELLINGEN }, bijgewerkt: null };
}

// ---------- Speelhal ----------
export function spel() {
  const d = laad();
  d.spel = Object.assign(leegSpel(), d.spel || {});
  return d.spel;
}

// Een potje vastleggen. bot = 0..6, ster = 1..3. Geeft de verandering terug.
export function registreerPotje({ bot, ster, uitslag, zetten, terug = 0 }) {
  const s = spel();
  const niveau = bot * 3 + (ster - 1);
  const oudTrofee = s.trofee[bot] || 0;
  let delta = 0;
  if (uitslag === 'winst') delta = 12 + niveau * 3 + (terug === 0 ? 5 : 0);
  else if (uitslag === 'remise') delta = 4 + Math.floor(niveau / 3);
  else delta = -3;
  s.score = Math.max(100, s.score + delta);
  s.potjes++;
  if (uitslag === 'winst') { s.gewonnen++; s.reeks++; s.besteReeks = Math.max(s.besteReeks, s.reeks); }
  else if (uitslag === 'remise') { s.remise++; s.reeks = 0; }
  else s.reeks = 0;
  let nieuweTrofee = 0;
  if (uitslag === 'winst' && ster > oudTrofee) { s.trofee[bot] = ster; nieuweTrofee = ster; }
  if (uitslag === 'winst' && zetten > 0 && (!s.snelsteMat || zetten < s.snelsteMat)) s.snelsteMat = zetten;
  s.geschiedenis.unshift({ datum: vandaag(), bot, ster, uitslag, zetten });
  s.geschiedenis = s.geschiedenis.slice(0, 30);
  markeerDag();
  bewaar();
  return { delta, nieuweTrofee, score: s.score };
}

// Vraag de browser om de gegevens niet zomaar op te ruimen (vooral belangrijk op iPad).
export async function vraagBlijvendeOpslag() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch { /* niet ondersteund */ }
  return false;
}

let data = null;

export function laad() {
  if (data) return data;
  try { data = JSON.parse(localStorage.getItem(SLEUTEL)) || leeg(); } catch { data = leeg(); }
  data = Object.assign(leeg(), data);
  data.instellingen = { ...STANDAARD_INSTELLINGEN, ...(data.instellingen || {}) };
  return data;
}

export function bewaar() {
  data.bijgewerkt = new Date().toISOString();
  try { localStorage.setItem(SLEUTEL, JSON.stringify(data)); return true; } catch { return false; }
}

export function opslagWerkt() {
  try { localStorage.setItem(SLEUTEL + '.test', '1'); localStorage.removeItem(SLEUTEL + '.test'); return true; } catch { return false; }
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

// Extra oefenen: telt opgeloste oefeningen; 1 XP per ster. Telt niet mee voor het openen van missies.
export function registreerExtra(missieId, { sterren, fouten, seconden }) {
  const d = laad();
  const m = missie(missieId);
  m.extra = m.extra || { opgelost: 0, sterren: 0, fouten: 0, tijd: 0 };
  m.extra.opgelost++; m.extra.sterren += sterren; m.extra.fouten += fouten; m.extra.tijd += Math.round(seconden);
  d.xp += sterren;
  d.extraXp = (d.extraXp || 0) + sterren;
  markeerDag();
  bewaar();
  return sterren;
}

export function vandaag() {
  const d = new Date(); // lokale datum, niet UTC
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Uitdaging van vandaag: per datum de sterren per oefening. 2 XP per ster.
export function dagUitdaging(datum) {
  const d = laad();
  d.dagen2 = d.dagen2 || {};
  if (!d.dagen2[datum]) d.dagen2[datum] = { sterren: {} };
  return d.dagen2[datum];
}

export function registreerDag(datum, itemId, sterren) {
  const d = laad();
  const dag = dagUitdaging(datum);
  const oud = dag.sterren[itemId] || 0;
  let xp = 0;
  if (sterren > oud) { xp = (sterren - oud) * 2; dag.sterren[itemId] = sterren; d.xp += xp; d.dagXp = (d.dagXp || 0) + xp; }
  markeerDag();
  bewaar();
  return xp;
}

export function sterrenVan(missieId) {
  const m = laad().missies[missieId];
  return m ? Object.values(m.sterren).reduce((a, b) => a + b, 0) : 0;
}

export function markeerKlaar(missieId) { missie(missieId).klaar = true; bewaar(); }

// Gaat het goed: rest van de reeks overslaan. Telt als voltooid en opent de volgende missie.
export function zetMeester(missieId) {
  const m = missie(missieId);
  m.meester = true; m.klaar = true;
  bewaar();
}

// Een les met de hand als gekend aanduiden (bv. na verlies van de voortgang). Sterren blijven zoals ze zijn.
export function zetVrijgegeven(missieId, aan) {
  const m = missie(missieId);
  m.vrijgegeven = !!aan;
  if (aan) m.klaar = true;
  bewaar();
}

// Milde dagreeks: we tellen gewoon het aantal dagen dat je oefende. Een gemiste dag kost niets.
export function markeerDag() {
  const d = laad();
  const nu = vandaag();
  if (!d.dagen.includes(nu)) d.dagen.push(nu);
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

// Ingelezen voortgang (bestand of code) nooit blind vertrouwen: alles opnieuw opbouwen
// met enkel geldige sleutels en waarden. Zo kan een vreemd bestand niets kapotmaken.
const ID = /^[A-Za-z0-9-]{1,40}$/;
const DAG = /^\d{4}-\d{2}-\d{2}$/;
const getal = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);

function schoonObject(bron, waarde) {
  const uit = Object.create(null);
  if (!bron || typeof bron !== 'object') return {};
  for (const [k, v] of Object.entries(bron)) if (ID.test(k)) uit[k] = waarde(v);
  return { ...uit };
}

// XP is altijd af te leiden uit de sterren: 10 per les-ster, 1 per extra-ster, 2 per ster van de dagelijkse uitdaging.
function rekenXp(d) {
  let xp = 0;
  for (const m of Object.values(d.missies || {})) xp += Object.values(m.sterren || {}).reduce((a, b) => a + b, 0) * 10 + ((m.extra && m.extra.sterren) || 0);
  for (const dag of Object.values(d.dagen2 || {})) xp += Object.values(dag.sterren || {}).reduce((a, b) => a + b, 0) * 2;
  return xp;
}

function controleer(nieuw) {
  if (!nieuw || typeof nieuw !== 'object' || !nieuw.missies || typeof nieuw.missies !== 'object') throw new Error('Geen ChesSenne-voortgang');
  const schoon = { versie: 1, missies: {}, badges: [], dagen: [], opRij: getal(nieuw.opRij, 100000), xp: 0 };
  for (const [id, m] of Object.entries(nieuw.missies)) {
    if (!ID.test(id) || !m || typeof m !== 'object') continue;
    schoon.missies[id] = {
      sterren: schoonObject(m.sterren, (v) => getal(v, 3)),
      gedaan: schoonObject(m.gedaan, (v) => v === true),
      fouten: schoonObject(m.fouten, (v) => getal(v, 100000)),
      tijd: schoonObject(m.tijd, (v) => getal(v, 10000000)),
      klaar: m.klaar === true,
      vrijgegeven: m.vrijgegeven === true,
      meester: m.meester === true,
      extra: m.extra && typeof m.extra === 'object' ? { opgelost: getal(m.extra.opgelost, 1e6), sterren: getal(m.extra.sterren, 3e6), fouten: getal(m.extra.fouten, 1e7), tijd: getal(m.extra.tijd, 1e9) } : undefined,
      record: schoonObject(m.record, (v) => getal(v, 1000)),
      laatst: typeof m.laatst === 'string' && !Number.isNaN(Date.parse(m.laatst)) ? new Date(m.laatst).toISOString() : null,
    };
  }
  if (Array.isArray(nieuw.badges)) schoon.badges = [...new Set(nieuw.badges.filter((b) => typeof b === 'string' && ID.test(b)))];
  if (Array.isArray(nieuw.dagen)) schoon.dagen = [...new Set(nieuw.dagen.filter((d) => typeof d === 'string' && DAG.test(d)))].sort();
  schoon.dagen2 = {};
  if (nieuw.dagen2 && typeof nieuw.dagen2 === 'object') for (const [datum, dag] of Object.entries(nieuw.dagen2)) if (DAG.test(datum)) schoon.dagen2[datum] = { sterren: schoonObject(dag && dag.sterren, (v) => getal(v, 3)) };
  schoon.spel = schoonSpel(nieuw.spel);
  schoon.xp = rekenXp(schoon);
  return schoon;
}

function schoonSpel(sp) {
  const s = leegSpel();
  if (!sp || typeof sp !== 'object') return s;
  s.score = Math.max(100, getal(sp.score, 100000) || 400);
  if (sp.trofee && typeof sp.trofee === 'object') for (const [k, v] of Object.entries(sp.trofee)) if (/^[0-6]$/.test(k)) s.trofee[k] = getal(v, 3);
  for (const k of ['potjes', 'gewonnen', 'remise', 'reeks', 'besteReeks', 'snelsteMat']) s[k] = getal(sp[k], 1e6);
  if (Array.isArray(sp.geschiedenis)) s.geschiedenis = sp.geschiedenis.slice(0, 30).filter((g) => g && typeof g === 'object').map((g) => ({
    datum: typeof g.datum === 'string' && DAG.test(g.datum) ? g.datum : '', bot: getal(g.bot, 6), ster: getal(g.ster, 3),
    uitslag: ['winst', 'verlies', 'remise'].includes(g.uitslag) ? g.uitslag : 'verlies', zetten: getal(g.zetten, 1000) }));
  if (sp.mini && typeof sp.mini === 'object') for (const [k, v] of Object.entries(sp.mini)) {
    if (/^[a-z0-9-]{1,40}$/.test(k) && v && typeof v === 'object') s.mini[k] = { sterren: getal(v.sterren, 3), keer: getal(v.keer, 1e6) };
  }
  return s;
}

// Twee toestellen samenvoegen: van elke opdracht blijft het beste resultaat bewaard.
export function samenvoegen(ander) {
  const d = laad();
  ander = controleer(ander);
  for (const [id, m2] of Object.entries(ander.missies)) {
    const m = missie(id);
    for (const [it, s] of Object.entries(m2.sterren || {})) m.sterren[it] = Math.max(m.sterren[it] || 0, s);
    for (const [it, ok] of Object.entries(m2.gedaan || {})) if (ok === true) m.gedaan[it] = true;
    for (const [it, f] of Object.entries(m2.fouten || {})) m.fouten[it] = Math.max(m.fouten[it] || 0, f);
    for (const [it, t] of Object.entries(m2.tijd || {})) m.tijd[it] = Math.max(m.tijd[it] || 0, t);
    m.klaar = m.klaar || !!m2.klaar;
    m.vrijgegeven = m.vrijgegeven || m2.vrijgegeven === true;
    m.meester = m.meester || m2.meester === true;
    if (m2.extra) { m.extra = m.extra || { opgelost: 0, sterren: 0, fouten: 0, tijd: 0 }; for (const k of ['opgelost', 'sterren', 'fouten', 'tijd']) m.extra[k] = Math.max(m.extra[k] || 0, m2.extra[k] || 0); }
    if (m2.record) { m.record = m.record || {}; for (const [k, v] of Object.entries(m2.record)) m.record[k] = Math.max(m.record[k] || 0, v); }
    if (m2.laatst && (!m.laatst || m2.laatst > m.laatst)) m.laatst = m2.laatst;
  }
  d.badges = [...new Set([...d.badges, ...(ander.badges || [])])];
  d.dagen = [...new Set([...d.dagen, ...(ander.dagen || [])])].sort();
  d.opRij = Math.max(d.opRij, ander.opRij || 0);
  // XP is altijd 10 per ster: opnieuw uitrekenen zodat niets dubbel telt.
  d.dagen2 = d.dagen2 || {};
  for (const [datum, dag] of Object.entries(ander.dagen2 || {})) {
    const hier = d.dagen2[datum] = d.dagen2[datum] || { sterren: {} };
    for (const [it, v] of Object.entries(dag.sterren)) hier.sterren[it] = Math.max(hier.sterren[it] || 0, v);
  }
  const s = spel(), s2 = ander.spel || leegSpel();
  s.score = Math.max(s.score, s2.score);
  for (const [k, v] of Object.entries(s2.trofee)) s.trofee[k] = Math.max(s.trofee[k] || 0, v);
  for (const [k, v] of Object.entries(s2.mini || {})) { const o = s.mini[k] || { sterren: 0, keer: 0 }; s.mini[k] = { sterren: Math.max(o.sterren, v.sterren), keer: Math.max(o.keer, v.keer) }; }
  for (const k of ['potjes', 'gewonnen', 'remise', 'besteReeks']) s[k] = Math.max(s[k], s2[k]);
  if (s2.snelsteMat && (!s.snelsteMat || s2.snelsteMat < s.snelsteMat)) s.snelsteMat = s2.snelsteMat;
  if (!s.geschiedenis.length) s.geschiedenis = s2.geschiedenis;
  d.xp = rekenXp(d);
  bewaar();
  return d;
}

// Alles vervangen door de andere voortgang (instellingen van dit toestel blijven).
export function vervang(ander) {
  ander = controleer(ander);
  const inst = laad().instellingen;
  data = Object.assign(leeg(), ander, { instellingen: inst });
  bewaar();
  return data;
}

export function leesBestand(bestand) {
  return new Promise((ok, nok) => {
    const r = new FileReader();
    r.onload = () => { try { ok(controleer(JSON.parse(r.result))); } catch (e) { nok(e); } };
    r.onerror = () => nok(r.error);
    r.readAsText(bestand);
  });
}

// Oude naam, blijft werken: laadt een bestand en voegt het samen.
export async function importeer(bestand) { return samenvoegen(await leesBestand(bestand)); }

// Overdrachtscode: de voortgang als één regel tekst, om te plakken op een ander toestel.
export function maakCode() {
  const d = laad();
  const { instellingen, ...rest } = d; // instellingen horen bij het toestel
  const json = JSON.stringify(rest);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return 'CS1:' + btoa(bin);
}

export function leesCode(code) {
  const schoon = String(code).trim().replace(/\s+/g, '');
  if (!schoon.startsWith('CS1:')) throw new Error('Dit is geen ChesSenne-code');
  const bin = atob(schoon.slice(4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return controleer(JSON.parse(new TextDecoder().decode(bytes)));
}

export function wisAlles() {
  const inst = laad().instellingen;
  data = leeg();
  data.instellingen = inst;
  bewaar();
}

// Een minispel uit de Speelhal vastleggen. Geeft true als dit een nieuw record is.
export function registreerMini(id, sterren) {
  const s = spel();
  if (!s.mini || typeof s.mini !== 'object') s.mini = {};
  const o = s.mini[id] || { sterren: 0, keer: 0 };
  const record = sterren > o.sterren;
  s.mini[id] = { sterren: Math.max(o.sterren, sterren), keer: o.keer + 1 };
  bewaar();
  return record;
}
