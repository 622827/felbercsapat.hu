# Automatikus ellenőrzés

`node teszt/smoke.js` és `node teszt/frissites.js` – kitalált adatokkal (valódi név, szám vagy jelszó nélkül) végigkattintja
a főoldal füleit, a Munkatársak oldalt (admin és munkatárs nézetben) és a Telefonparty oldalt.
Hibát jelez, ha JavaScript-hiba van, ha a képernyőn „NaN”, „undefined”, „null” vagy „[object Object]” jelenik meg,
vagy ha szétesik az elrendezés.

A GitHubon minden pull requestnél és a main ágra kerüléskor automatikusan lefut
(`.github/workflows/ellenorzes.yml`). Élesítés (merge) csak zöld ellenőrzés után.

- `gas.js` – a Google Apps Script (szb-script/Code.gs) szimulációja
- `elemzesmock.js` – az „Elemzés összegző” táblázat szimulációja
- `frissites.js` – minden Frissítés gombot megnyom (lassított szerverrel), és ellenőrzi, hogy friss adat jön és a gomb visszaáll
