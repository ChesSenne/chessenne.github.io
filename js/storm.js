// ChesSenne: Storm, het paardje dat aanmoedigt. Nooit twee keer kort na elkaar dezelfde zin.
let zinnen = null;
const recent = [];

export async function laadStorm(pad = 'content/storm.json') {
  try { zinnen = await (await fetch(pad)).json(); } catch { zinnen = { goed: ['Goed zo!'], fout: ['Probeer opnieuw.'], start: ['Daar gaan we!'], hint: ['Tip?'], klaar: ['Gelukt!'] }; }
  return zinnen;
}

export function zin(soort) {
  const lijst = (zinnen && zinnen[soort]) || ['Goed bezig!'];
  const kandidaten = lijst.filter((z) => !recent.includes(z));
  const keuze = (kandidaten.length ? kandidaten : lijst)[Math.floor(Math.random() * (kandidaten.length || lijst.length))];
  recent.push(keuze);
  if (recent.length > 8) recent.shift();
  return keuze;
}

export function zeg(ballonEl, soort, tekst) {
  if (!ballonEl) return;
  ballonEl.textContent = tekst || zin(soort);
  ballonEl.classList.remove('pop');
  void ballonEl.offsetWidth; // animatie opnieuw starten
  ballonEl.classList.add('pop');
}
