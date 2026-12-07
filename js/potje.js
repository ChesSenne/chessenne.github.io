// ChesSenne: een potje tegen een tegenstander van de Schaakladder, met coach Storm.
import { Chess } from '../vendor/chess.js';
import { Bord } from './bord.js';
import { besteZetten } from './analyse.js';
import { laad, spel, registreerPotje } from './voortgang.js';
import { RANGEN, TROFEE, TROFEENAAM, mijnRang, rangNaam, magSpelen, niveau as niveauVan } from './ladder.js';
import { initAlgemeen } from './algemeen.js';
import { geluid, confetti } from './feest.js';
import { kiesPromotie, isPromotie } from './promotie.js';
import { inGevaar } from './hulp.js';

const $ = (s) => document.querySelector(s);
initAlgemeen();

// ---------- opzet ----------
const q = new URLSearchParams(location.search);
const botNr = Math.max(0, Math.min(6, parseInt(q.get('bot') || '0', 10) || 0));
const ster = Math.max(1, Math.min(3, parseInt(q.get('ster') || '1', 10) || 1));
if (!magSpelen(botNr, ster) && q.get('test') !== '1') location.replace('index.html');

const BOT = RANGEN[botNr];
const NIVEAU = niveauVan(botNr, ster);
const rangVoor = mijnRang();
// Om beurten wit en zwart, zoals in de les. ?kleur=w of b kan het vastzetten.
const IK = q.get('kleur') === 'b' || q.get('kleur') === 'w' ? q.get('kleur') : (spel().potjes % 2 === 0 ? 'w' : 'b');
const HIJ = IK === 'w' ? 'b' : 'w';
const NAAM = { p: 'pion', n: 'paard', b: 'loper', r: 'toren', q: 'dame', k: 'koning' };
const NL = { K: 'K', Q: 'D', R: 'T', B: 'L', N: 'P' };
const WAARDE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const lw = (t) => (t === 'n' ? 'het' : 'je') + ' ' + NAAM[t];
const nl = (san) => san.replace(/[KQRBN]/g, (m) => NL[m]);

const c = new Chess();
const bord = new Bord($('#bord'), { orientatie: IK });
bord.toonStippen = true;
bord.kleurAanZet = IK;
bord.geefZetten = (v) => c.moves({ square: v, verbose: true }).map((z) => z.to);

let terugOver = BOT.terug, tipsOver = BOT.terug === Infinity ? Infinity : Math.max(1, BOT.terug);
let terugGebruikt = 0;
let klaar = false;
const log = []; // per zet van mij: { nr, san, verlies, winst, gemist, gemistStuk, gemistVeld, hangStuk }
let laatste = null;

// ---------- tegenstander in de achtergrond ----------
let worker = null, volgnr = 0;
const wachtend = new Map();
try {
  worker = new Worker('js/motor-worker.js', { type: 'module' });
  worker.onmessage = (e) => { const w = wachtend.get(e.data.id); if (w) { wachtend.delete(e.data.id); w(e.data); } };
  worker.onerror = () => { worker = null; };
} catch { worker = null; }

async function vraagZet(fen, niveau) {
  if (worker) {
    return new Promise((ok) => { const id = ++volgnr; wachtend.set(id, ok); worker.postMessage({ id, fen, niveau }); });
  }
  const { kiesZet } = await import('./motor.js');
  await new Promise((r) => setTimeout(r, 30));
  return kiesZet(fen, niveau);
}

// ---------- Storm ----------
const POSE = { wijst: 'assets/spel/storm-wijst.webp', denkt: 'assets/spel/storm-denkt.webp', juicht: 'assets/spel/storm-juicht.webp', troost: 'assets/spel/storm-troost.webp' };
const recent = [];
function kies(lijst) {
  const vrij = lijst.filter((z) => !recent.includes(z));
  const z = (vrij.length ? vrij : lijst)[Math.floor(Math.random() * (vrij.length || lijst.length))];
  recent.push(z); if (recent.length > 6) recent.shift();
  return z;
}
function zeg(tekst, pose = 'wijst') {
  $('#zegt').textContent = tekst;
  $('#stormBeeld').src = POSE[pose];
  $('#zegt').classList.remove('pop'); void $('#zegt').offsetWidth; $('#zegt').classList.add('pop');
}
const ZINNEN = {
  slaan: ['Mooi gepakt!', 'Gratis materiaal, zo zie ik het graag.', 'Hap! Weer een stuk minder voor de tegenstander.', 'Goed gezien. Dat stuk stond los.'],
  schaak: ['Schaak! Hij moet nu reageren.', 'Daar schrikt de koning van.', 'Schaak geven is aanvallen op de koning. Sterk!'],
  rustig: ['Rustige zet. Wat is zijn plan?', 'Kijk na elke zet van hem: wat valt hij aan?', 'Goed. Hou al je stukken gedekt.', 'Breng je stukken naar het midden.', 'Ik kijk mee. Jij doet het goed.'],
  kans: ['Kijk eens goed naar het bord. Zie je iets gratis?', 'Psst... staat er iets van hem los?', 'Hij heeft net iets laten hangen. Zie jij het?'],
  hijSloeg: ['Oei, die had ik ook niet zien komen. Volgende keer dekken!', 'Dat stuk stond niet gedekt. Les geleerd!', 'Jammer. Kijk na elke zet: wat valt hij aan?'],
};

// ---------- tekenen ----------
function teken() {
  bord.zetStelling(c.board());
  bord.wisMarkeringen();
  if (laatste) bord.markeer([laatste.from, laatste.to], 'laatst');
  if (c.inCheck()) {
    const k = c.board().flat().find((v) => v && v.type === 'k' && v.color === c.turn());
    if (k) bord.markeer([k.square], 'schaak');
  }
  geslagen();
  zetlijst();
  tellers();
}

function geslagen() {
  const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const nu = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const v of c.board().flat()) if (v && v.type !== 'k') nu[v.color][v.type]++;
  const vul = (el, kleur) => {
    el.replaceChildren();
    for (const t of ['q', 'r', 'b', 'n', 'p']) for (let i = 0; i < Math.max(0, start[t] - nu[kleur][t]); i++) {
      const img = document.createElement('img'); img.src = `assets/stukken/${kleur}${t.toUpperCase()}.svg`; img.alt = NAAM[t]; el.appendChild(img);
    }
  };
  vul($('#geslagenDoorMij'), HIJ);
  vul($('#geslagenDoorBot'), IK);
}

function zetlijst() {
  const h = c.history();
  const el = $('#zetlijst');
  el.replaceChildren();
  for (let i = 0; i < h.length; i += 2) {
    const r = document.createElement('div');
    r.className = 'zetrij';
    r.textContent = `${i / 2 + 1}. ${nl(h[i])}  ${h[i + 1] ? nl(h[i + 1]) : ''}`;
    el.appendChild(r);
  }
  el.scrollTop = el.scrollHeight;
}

function tellers() {
  $('#terugTeller').textContent = terugOver === Infinity ? '' : String(terugOver);
  $('#tipTeller').textContent = tipsOver === Infinity ? '' : String(tipsOver);
  $('#terug').disabled = klaar || terugOver <= 0 || c.history().length < 2 || bord.modus !== 'zet';
  $('#tip').disabled = klaar || tipsOver <= 0 || bord.modus !== 'zet';
  $('#opgeven').disabled = klaar;
}

// ---------- mijn zet ----------
async function probeer(van, naar) {
  const legaal = c.moves({ square: van, verbose: true }).some((z) => z.to === naar);
  if (!legaal) return null;
  const promotion = isPromotie(c.get(van), naar) ? await kiesPromotie(IK) : undefined;
  try { return c.move({ from: van, to: naar, promotion }); } catch { return null; }
}

function waaromNiet(van, naar) {
  const stuk = c.get(van);
  if (!stuk) return 'Kies eerst een van je stukken.';
  const alg = (sq) => 'abcdefgh'[sq & 15] + (8 - (sq >> 4));
  const pseudo = new Chess(c.fen())._moves({ legal: false }).some((m) => alg(m.from) === van && alg(m.to) === naar);
  if (pseudo && c.inCheck()) return 'Je koning staat schaak! Zoek een zet die het schaak opheft.';
  if (pseudo) return 'Dan komt je eigen koning schaak te staan. Dat mag niet.';
  return `Zo kan ${stuk.type === 'n' ? 'het' : 'de'} ${NAAM[stuk.type]} niet bewegen.`;
}

bord.opZet = async (van, naar) => {
  if (klaar || c.turn() !== IK) return;
  const fenVoor = c.fen();
  // eerst uitrekenen hoe goed elke zet is, dan pas zetten
  const voor = besteZetten({ c: new Chess(fenVoor) });
  const zet = await probeer(van, naar);
  if (!zet) { bord.flits(naar, 'rood'); zeg(waaromNiet(van, naar), 'denkt'); return; }
  const uci = zet.from + zet.to + (zet.promotion || '');
  const mijn = voor.scores.find((s) => s.uci === uci) || { score: voor.max };
  const verlies = Math.max(0, voor.max - mijn.score);
  const besteSlag = voor.beste.find((b) => b.slaat);
  const gemist = besteSlag && !zet.captured && verlies >= 2 ? besteSlag : null;
  const regel = { nr: Math.ceil(c.history().length / 2), san: nl(zet.san), verlies, winst: zet.captured ? WAARDE[zet.captured] : 0, gemist: !!gemist,
    gemistStuk: gemist ? NAAM[new Chess(fenVoor).get(gemist.naar)?.type || 'p'] : '', gemistVeld: gemist ? gemist.naar : '' };
  log.push(regel);
  laatste = zet;
  await bord.animeer(zet.from, zet.to, 260);
  geluid(zet.captured ? 'goed' : 'zet');
  teken();
  if (await einde()) return;

  // Een grote fout? Storm waarschuwt, zolang je nog mag terugnemen.
  if (verlies >= 2 && terugOver > 0) {
    const na = besteZetten({ c: new Chess(c.fen()) });
    const slag = na.beste.find((b) => b.slaat);
    let uitleg = 'Pas op! Na deze zet kan de tegenstander iets van je winnen.';
    if (slag) { const s = c.get(slag.naar); if (s) { uitleg = `Pas op! Nu kan ${BOT.bot} ${lw(s.type)} op ${slag.naar} slaan.`; regel.hangStuk = NAAM[s.type]; } }
    if (gemist) uitleg += ` En kijk: je kon zelf een ${regel.gemistStuk} slaan op ${gemist.naar}.`;
    const besluit = await vraag(uitleg);
    if (besluit === 'terug') {
      c.undo(); log.pop(); laatste = null; terugOver--; terugGebruikt++;
      teken();
      zeg('Goed zo. Kijk nog eens rustig: welke stukken van jou staan aangevallen?', 'wijst');
      bord.modus = 'zet'; tellers();
      return;
    }
  } else if (zet.captured) zeg(kies(ZINNEN.slaan), 'juicht');
  else if (c.inCheck()) zeg(kies(ZINNEN.schaak), 'juicht');
  else if (Math.random() < 0.35) zeg(kies(ZINNEN.rustig), 'wijst');
  await botZet();
};

function vraag(tekst) {
  zeg(tekst, 'denkt');
  bord.modus = 'geen'; tellers();
  $('#keuzes').hidden = false;
  return new Promise((ok) => {
    $('#neemTerug').onclick = () => { $('#keuzes').hidden = true; ok('terug'); };
    $('#speelDoor').onclick = () => { $('#keuzes').hidden = true; zeg('Oké, je speelt door. Probeer het nu te herstellen.', 'troost'); ok('door'); };
  });
}

// ---------- het lesthema van de tegenstander ----------
// Zoals de trainer in de simultaan: elke tegenstander laat bewust het thema van zijn les terugkomen.
// Pip en Slimme Sil laten soms een stuk onbewaakt staan, Hop valt graag aan, Bastion geeft graag schaak.
// Vera dreigt graag mat (verdedig je tegen mat?), Koning Odo biedt soms een ruil aan waarbij jij kan winnen als je goed telt.
const THEMA = { 0: { soort: 'hangen', kans: 0.35 }, 1: { soort: 'aanvallen', kans: 0.4 }, 2: { soort: 'hangen', kans: 0.2 }, 3: { soort: 'schaak', kans: 0.45 }, 4: { soort: 'matdreiging', kans: 0.35 }, 5: { soort: 'ruil', kans: 0.15 } };
let themaUitleg = '';
function themaZet() {
  const t = THEMA[botNr];
  themaUitleg = '';
  if (!t || Math.random() > t.kans * (1 - (ster - 1) * 0.25)) return null;
  const kandidaten = [];
  // Snel en eenvoudig: hangt een stuk van de tegenstander na zijn zet? (ongedekt aangevallen, of aangevallen door iets goedkopers)
  const hangt = (veld, eigenaar) => {
    const stuk = c.get(veld); if (!stuk) return false;
    const ander = eigenaar === 'w' ? 'b' : 'w';
    const aan = c.attackers(veld, ander); if (!aan.length) return false;
    if (!c.attackers(veld, eigenaar).length) return true;
    return Math.min(...aan.map((v) => WAARDE[c.get(v).type] || 0)) < WAARDE[stuk.type];
  };
  const stukkenVan = (kleur) => c.board().flat().filter((v) => v && v.color === kleur && v.type !== 'k').map((v) => v.square);
  for (const z of c.moves({ verbose: true })) {
    c.move(z);
    const hangend = stukkenVan(HIJ).filter((v) => hangt(v, HIJ));
    let ok = false;
    if (t.soort === 'hangen') ok = hangend.length === 1 && c.get(hangend[0]).type !== 'q' && !c.inCheck();
    else if (t.soort === 'aanvallen') ok = !hangend.length && stukkenVan(IK).some((v) => hangt(v, IK));
    else if (t.soort === 'schaak') ok = c.inCheck() && !hangend.length;
    else if (t.soort === 'ruil') ok = hangend.length === 1 && ['r', 'q'].includes(c.get(hangend[0]).type) && c.attackers(hangend[0], HIJ).length > 0 && !c.inCheck();
    else if (t.soort === 'matdreiging' && !hangend.length && !c.inCheck()) {
      // dreigt de computer na deze zet mat in één? (alsof jij zou passen)
      const d = c.fen().split(' '); d[1] = HIJ; d[3] = '-';
      const p = new Chess(); try { p.load(d.join(' '), { skipValidation: true }); } catch { p.clear(); }
      ok = p.moves({ verbose: true }).some((m) => { p.move(m); const mat = p.isCheckmate(); p.undo(); return mat; });
    }
    c.undo();
    if (ok) kandidaten.push(z);
  }
  if (!kandidaten.length) return null;
  const z = kandidaten[Math.floor(Math.random() * kandidaten.length)];
  themaUitleg = t.soort;
  return { zet: z.from + z.to + (z.promotion || '') };
}

// ---------- zet van de tegenstander ----------
async function botZet() {
  bord.modus = 'geen'; tellers();
  $('#denkt').hidden = false;
  const start = Date.now();
  const antw = themaZet() || await vraagZet(c.fen(), NIVEAU);
  const rust = Math.max(0, 650 - (Date.now() - start));
  await new Promise((r) => setTimeout(r, rust));
  $('#denkt').hidden = true;
  if (!antw || !antw.zet) return einde();
  const z = c.move({ from: antw.zet.slice(0, 2), to: antw.zet.slice(2, 4), promotion: antw.zet[4] || 'q' });
  laatste = z;
  await bord.animeer(z.from, z.to, 320);
  geluid('zet');
  teken();
  if (await einde()) return;
  // Laat hij iets hangen? In de lagere rangen geeft Storm een zachte duw.
  const nu = besteZetten({ c: new Chess(c.fen()) });
  const kans = nu.beste.find((b) => b.slaat) && nu.max - nu.scores.reduce((m, s) => Math.min(m, s.score), nu.max) >= 2;
  if (z.captured) zeg(kies(ZINNEN.hijSloeg), 'troost');
  else if (c.inCheck()) zeg('Schaak! Je koning wordt aangevallen. Weggaan, slaan of ertussen zetten?', 'denkt');
  else if (kans && botNr <= 2 && nu.beste.some((b) => b.slaat && WAARDE[c.get(b.naar)?.type || 'p'] >= 3)) zeg(kies(ZINNEN.kans), 'wijst');
  else if (themaUitleg === 'matdreiging') zeg('Opgelet! Vera dreigt mat. Welk veld wil ze gebruiken? Weggaan, dekken, slaan of ertussen?', 'denkt');
  else if (themaUitleg === 'ruil') zeg('Koning Odo laat iets aangevallen staan. Tel goed: win je punten als je slaat?', 'wijst');
  else if (botNr <= 3) {
    // Hardop denken, zoals de trainer in de simultaan: benoem het gevaar en de vier manieren om te verdedigen.
    const gevaar = inGevaar(c.fen(), IK).map((v) => ({ v, s: c.get(v) })).filter((x) => x.s).sort((a, b) => WAARDE[b.s.type] - WAARDE[a.s.type])[0];
    if (gevaar) zeg(`Ik denk even hardop: ${lw(gevaar.s.type)} op ${gevaar.v} staat aangevallen. Wat kan je doen? Weggaan, dekken, slaan of ertussen zetten?`, 'denkt');
  }
  bord.modus = 'zet'; bord.kleurAanZet = IK; tellers();
}

// ---------- knoppen ----------
$('#terug').addEventListener('click', () => {
  if (terugOver <= 0 || c.history().length < 2 || klaar) return;
  c.undo(); c.undo(); log.pop();
  terugOver--; terugGebruikt++;
  laatste = null; teken();
  zeg('Zet teruggenomen. Welke zet is beter?', 'denkt');
});

$('#tip').addEventListener('click', async () => {
  if (tipsOver <= 0 || klaar) return;
  tipsOver--; tellers();
  zeg('Even denken...', 'denkt');
  bord.modus = 'geen';
  const antw = await vraagZet(c.fen(), 14);
  bord.modus = 'zet'; tellers();
  if (!antw || !antw.zet) return;
  bord.wisPijlen();
  bord.pijlen([[antw.zet.slice(0, 2), antw.zet.slice(2, 4), 'groen']]);
  const s = c.get(antw.zet.slice(0, 2));
  zeg(`Mijn tip: probeer ${lw(s.type)} van ${antw.zet.slice(0, 2)} naar ${antw.zet.slice(2, 4)}. Snap je waarom?`, 'wijst');
  setTimeout(() => bord.wisPijlen(), 6000);
});

$('#opgeven').addEventListener('click', () => {
  if (klaar) return;
  if (!confirmOpgeven()) return;
  afsluiten('verlies', 'Je gaf op. Geen probleem: elke schaker geeft wel eens op.');
});
let opgevenGevraagd = false;
function confirmOpgeven() {
  if (opgevenGevraagd) return true;
  opgevenGevraagd = true;
  zeg('Wil je echt opgeven? Druk nog een keer op Opgeven om te bevestigen.', 'denkt');
  setTimeout(() => { opgevenGevraagd = false; }, 5000);
  return false;
}

// ---------- einde ----------
async function einde() {
  if (!c.isGameOver()) return false;
  if (c.isCheckmate()) {
    if (c.turn() === IK) afsluiten('verlies', `Schaakmat. ${BOT.bot} wint dit keer.`);
    else afsluiten('winst', `Schaakmat! Je verslaat ${BOT.bot}.`);
  } else {
    let r = 'Remise.';
    if (c.isStalemate()) r = 'Pat: de koning aan zet kan nergens heen en staat niet schaak. Dat is remise.';
    else if (c.isInsufficientMaterial()) r = 'Remise: er zijn te weinig stukken over om nog mat te zetten.';
    else if (c.isThreefoldRepetition()) r = 'Remise: dezelfde stelling kwam drie keer terug.';
    else r = 'Remise: vijftig zetten zonder slag of pionzet.';
    afsluiten('remise', r);
  }
  return true;
}

function afsluiten(uitslag, tekst) {
  klaar = true; bord.modus = 'geen'; tellers();
  const zetten = Math.ceil(c.history().length / 2);
  const res = registreerPotje({ bot: botNr, ster, uitslag, zetten, terug: terugGebruikt });
  const rangNa = mijnRang();
  $('#kopScore').textContent = res.score;
  $('#uitslagTitel').textContent = uitslag === 'winst' ? 'Gewonnen!' : uitslag === 'remise' ? 'Gelijkspel' : 'Verloren';
  $('#uitslagTekst').textContent = tekst;
  $('#uitslagBeeld').src = uitslag === 'winst' ? POSE.juicht : POSE.troost;
  $('#delta').textContent = `Schaakscore ${res.delta >= 0 ? '+' : ''}${res.delta}  (nu ${res.score})`;
  $('#delta').className = 'delta ' + (res.delta >= 0 ? 'plus' : 'min');

  const bel = $('#beloning');
  if (rangNa > rangVoor) {
    bel.hidden = false;
    $('#beloningBeeld').src = RANGEN[Math.min(rangNa, RANGEN.length - 1)].embleem;
    $('#beloningTekst').textContent = rangNa >= RANGEN.length ? 'Je bent nu Kampioen van de Schaakladder!' : `Nieuwe rang: ${rangNaam(rangNa)}! Er wacht een nieuwe tegenstander op je.`;
  } else if (res.nieuweTrofee) {
    bel.hidden = false;
    $('#beloningBeeld').src = TROFEE[res.nieuweTrofee];
    $('#beloningTekst').textContent = `Nieuwe trofee: ${TROFEENAAM[res.nieuweTrofee]} tegen ${BOT.bot}!`;
  }

  terugblik(uitslag);

  let volgende = { bot: botNr, ster };
  if (uitslag === 'winst') volgende = ster < 3 ? { bot: botNr, ster: ster + 1 } : (botNr < 6 ? { bot: botNr + 1, ster: 1 } : volgende);
  $('#nogEens').href = `potje.html?bot=${volgende.bot}&ster=${volgende.ster}`;
  $('#nogEens').querySelector('span').textContent = volgende.bot !== botNr || volgende.ster !== ster ? `Volgende: ${RANGEN[volgende.bot].bot}, sterkte ${volgende.ster}` : 'Nog een potje';

  if (uitslag === 'winst') { geluid('klaar'); confetti(); zeg('Gewonnen! Wat een potje.', 'juicht'); }
  else zeg(uitslag === 'remise' ? 'Gelijkspel. Volgende keer pak je hem!' : 'Verliezen hoort erbij. Kijk naar de terugblik en probeer opnieuw.', 'troost');
  setTimeout(() => { const d = $('#uitslag'); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }, 900);
}

function terugblik(uitslag) {
  const vak = $('#terugblik');
  vak.replaceChildren();
  const kop = document.createElement('h3'); kop.textContent = 'Terugblik van Storm'; vak.appendChild(kop);
  const ul = document.createElement('ul');
  const punt = (tekst, link, label) => {
    const li = document.createElement('li');
    li.appendChild(document.createTextNode(tekst));
    if (link) { const a = document.createElement('a'); a.href = link; a.className = 'oefenlink'; a.textContent = label; li.append(' ', a); }
    ul.appendChild(li);
  };
  const goed = [...log].filter((r) => r.winst >= 3 && r.verlies < 1).sort((a, b) => b.winst - a.winst)[0];
  if (goed) punt(`Sterkste zet: zet ${goed.nr}, ${goed.san}. Daar won je materiaal.`);
  const fout = [...log].filter((r) => r.verlies >= 2 && !r.gemist).sort((a, b) => b.verlies - a.verlies)[0];
  if (fout) punt(`Om op te letten: zet ${fout.nr}, ${fout.san}. ${fout.hangStuk ? `Daarna kon de tegenstander je ${fout.hangStuk} slaan.` : 'Daarna kon de tegenstander iets winnen.'}`, 'missie.html?m=level1/m06-verdedigen', 'Oefen: Verdedigen');
  const gemist = [...log].filter((r) => r.gemist).sort((a, b) => b.verlies - a.verlies)[0];
  if (gemist) punt(`Gemiste kans: bij zet ${gemist.nr} kon je een ${gemist.gemistStuk} slaan op ${gemist.gemistVeld}.`, 'missie.html?m=level1/m07-ongedekt', 'Oefen: Sla een ongedekt stuk');
  if (!ul.children.length) punt(uitslag === 'winst' ? 'Geen grote fouten. Heel sterk gespeeld!' : 'Geen grote stukverliezen. Probeer volgende keer zelf meer aan te vallen.');
  if (uitslag !== 'winst' && !fout && !gemist) punt('Train schaak en mat in het Trainingskamp.', 'missie.html?m=level1/m08-schaak', 'Oefen: Schaak');
  vak.appendChild(ul);
}

// ---------- start ----------
function start() {
  const r = mijnRang();
  const d = laad();
  $('#botBeeld').src = BOT.botBeeld;
  $('#botNaam').textContent = BOT.bot;
  $('#botSterren').textContent = 'sterkte ' + '★'.repeat(ster) + '☆'.repeat(3 - ster);
  $('#mijnEmbleem').src = RANGEN[Math.min(r, RANGEN.length - 1)].embleem;
  $('#mijnNaam').textContent = (d.instellingen.naam || '').trim() || 'Jij';
  $('#mijnRang').textContent = rangNaam(r);
  $('#kopScore').textContent = spel().score;
  $('#titel').textContent = `Tegen ${BOT.bot}`;
  teken();
  if (IK === 'w') {
    bord.modus = 'zet';
    zeg(`${BOT.intro} Tip: ${BOT.tip} Jij speelt met wit en begint.`, 'wijst');
  } else {
    zeg(`${BOT.intro} Deze keer speel jij met zwart: ${BOT.bot} begint. Tip: ${BOT.tip}`, 'wijst');
    setTimeout(() => botZet(), 1200);
  }
  if (q.get('test') === '1') window.__potje = { c, bord, log, afsluiten, botZet, get klaar() { return klaar; } };
}
start();
