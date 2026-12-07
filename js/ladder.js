// ChesSenne: de Schaakladder. Zeven rangen, elk met een tegenstander op drie sterktes.
import { spel } from './voortgang.js';

export const RANGEN = [
  { naam: 'Pion', embleem: 'assets/spel/rang-pion.webp', bot: 'Pip', botBeeld: 'assets/spel/bot-pion.webp', terug: Infinity,
    intro: 'Pip is net zo nieuw als jij. Hij laat vaak stukken hangen. Pak ze!', tip: 'Kijk bij elke zet: kan ik iets gratis slaan?' },
  { naam: 'Paard', embleem: 'assets/spel/rang-paard.webp', bot: 'Hop', botBeeld: 'assets/spel/bot-paard.webp', terug: 6,
    intro: 'Hop springt overal heen, maar denkt niet ver vooruit.', tip: 'Let op de sprongen van zijn paarden.' },
  { naam: 'Loper', embleem: 'assets/spel/rang-loper.webp', bot: 'Slimme Sil', botBeeld: 'assets/spel/bot-loper.webp', terug: 4,
    intro: 'Sil sluipt over de diagonalen. Hij slaat alles wat jij laat liggen.', tip: 'Staat elk stuk van jou gedekt?' },
  { naam: 'Toren', embleem: 'assets/spel/rang-toren.webp', bot: 'Bastion', botBeeld: 'assets/spel/bot-toren.webp', terug: 3,
    intro: 'Bastion is sterk en geduldig. Hij straft elke slordige zet.', tip: 'Breng eerst al je stukken in het spel.' },
  { naam: 'Dame', embleem: 'assets/spel/rang-dame.webp', bot: 'Vera', botBeeld: 'assets/spel/bot-dame.webp', terug: 2,
    intro: 'Vera valt aan waar ze kan. Verdedig goed en sla terug.', tip: 'Kijk naar elke schaak en elke slagzet van de tegenstander.' },
  { naam: 'Koning', embleem: 'assets/spel/rang-koning.webp', bot: 'Koning Odo', botBeeld: 'assets/spel/bot-koning.webp', terug: 1,
    intro: 'Odo is oud en wijs. Hij maakt bijna geen fouten meer.', tip: 'Denk aan zijn beste antwoord, niet aan je hoop.' },
  { naam: 'Grootmeester', embleem: 'assets/spel/rang-grootmeester.webp', bot: 'Meester Uil', botBeeld: 'assets/spel/bot-grootmeester.webp', terug: 0,
    intro: 'De eindbaas. Meester Uil ziet alles. Wie hem verslaat, is een echte kampioen.', tip: 'Geduld. Wacht op zijn ene foutje.' },
];

// Elke tegenstander hoort bij een les uit het Trainingskamp: daar train je wat je nodig hebt om hem te verslaan.
export const TRAINING = [
  { pad: 'level1/m04-aanvallen', titel: 'Aanvallen en slaan' },
  { pad: 'level1/m06-verdedigen', titel: 'Verdedigen' },
  { pad: 'level1/m07-ongedekt', titel: 'Sla een ongedekt stuk' },
  { pad: 'level1/m08-schaak', titel: 'Schaak' },
  { pad: 'level1/m09-mat', titel: 'Mat' },
  { pad: 'level1/m12-ruilen', titel: 'Ruilen' },
  { pad: 'level1/m10-mat-in-een', titel: 'Mat in één' },
];
export function rangVoorLes(pad) { return TRAINING.findIndex((t) => t.pad === pad); }

export const TROFEE = ['', 'assets/spel/trofee-brons.webp', 'assets/spel/trofee-zilver.webp', 'assets/spel/trofee-goud.webp'];
export const TROFEENAAM = ['', 'brons', 'zilver', 'goud'];

// Je rang: het aantal tegenstanders dat je met drie sterren versloeg (0 tot 7).
export function mijnRang() {
  const s = spel();
  let r = 0;
  while (r < RANGEN.length && (s.trofee[r] || 0) >= 3) r++;
  return r;
}

export function rangNaam(r) {
  return r >= RANGEN.length ? 'Kampioen' : RANGEN[r].naam;
}

// Welke tegenstander en sterkte staat nu klaar?
export function volgendePotje() {
  const s = spel();
  const r = Math.min(mijnRang(), RANGEN.length - 1);
  const ster = Math.min(3, (s.trofee[r] || 0) + 1);
  return { bot: r, ster };
}

// Mag je tegen deze bot op deze sterkte spelen?
export function magSpelen(bot, ster) {
  const s = spel();
  if (bot > mijnRang()) return false;
  return ster <= Math.min(3, (s.trofee[bot] || 0) + 1);
}

export const niveau = (bot, ster) => bot * 3 + (ster - 1);
