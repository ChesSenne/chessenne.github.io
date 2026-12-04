# Beveiliging

ChesSenne is een statische website zonder login, zonder server en zonder tracking.
Alle voortgang blijft in de browser van het toestel.

## Wat de site zelf doet

- Een Content-Security-Policy op elke pagina: alleen eigen scripts, stijlen, lettertypes en afbeeldingen.
  Geen externe oproepen, geen inline scripts.
- Geen referrer naar andere sites.
- Ingelezen voortgang (bestand of overdrachtscode) wordt volledig nagekeken en opnieuw opgebouwd
  met enkel geldige waarden voor hij bewaard wordt.
- Alle bibliotheken staan lokaal in de repo (`vendor/`), er wordt niets van een CDN geladen.
- Foto's van het cursusmateriaal (`bron/`) komen nooit in de repo.

## Een probleem melden

Zie je een beveiligingsprobleem? Meld het via **Security > Report a vulnerability** in deze repo
(privé melden), niet via een gewone issue.
