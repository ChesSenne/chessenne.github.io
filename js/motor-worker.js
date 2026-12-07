// ChesSenne: de tegenstander rekent in de achtergrond, zodat het scherm vlot blijft.
import { kiesZet } from './motor.js';

self.onmessage = (e) => {
  const { id, fen, niveau } = e.data;
  let antwoord = null;
  try { antwoord = kiesZet(fen, niveau); } catch (fout) { antwoord = { fout: String(fout) }; }
  self.postMessage({ id, ...antwoord });
};
