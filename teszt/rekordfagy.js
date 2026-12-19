// Év végi rekord befagyasztása: a fagyasztás után beírt ES már nem számít a rekordba. Kitalált adatokkal.
const path = require('path'), GY = path.join(__dirname, '..');
const gas = require(GY + '/teszt/gas.js')(path.join(GY, 'szb-script/Code.gs'), [["'IDE_A_SAJAT_EMAIL_CIMED'", "'admin@pelda.hu'"], ["'IDE_AZ_ELSO_JELSZAVAD'", "'AdminJelszo1'"]]);
const { letrehoz } = require(GY + '/teszt/elemzesmock.js'); const E = letrehoz({ extra: true });
const eredeti = gas.ctx.SpreadsheetApp.openById;
gas.ctx.SpreadsheetApp.openById = id => id === '1zHKPw1AfyDcGJ47TjvjzGOTFfaruDY72oJzD5s4iI1U' ? E.ss : eredeti(id);
gas.ctx.SpreadsheetApp.flush = () => {};
const p = b => { const r = gas.post(b); if (r.hiba) throw new Error(b.muvelet + ': ' + r.hiba); return r; };
let ok = 0; const ell = (f, m) => { if (!f) { console.log('✗ ' + m); process.exitCode = 1; } else { ok++; console.log('✓ ' + m); } };
const valodi = Date.now, FAGY = Date.parse('2026-12-19T19:00:00Z');
const A = p({ muvelet: 'belepes', email: 'admin@pelda.hu', jelszo: 'AdminJelszo1' }).token;
p({ muvelet: 'munkatarsTomeg', token: A, lista: [{ nev: 'Teszt Mária', csapat: 'Alfa csapat', pozicio: 'VJ' }] });
const osszeg = d => (d.munkatarsak.find(m => m.nev === 'Teszt Mária') || { sorok: [] }).sorok.reduce((n, r) => n + (r[6] || 0), 0);
const fagyOsszeg = f => f.munkatarsak.find(m => m.nev === 'Teszt Mária').t.reduce((n, x) => n + x[1], 0);
try {
  Date.now = () => FAGY - 3600e3;
  let d = p({ muvelet: 'pipelineOsszesito', token: A, friss: true });
  ell(d.rekordFagy === null, 'fagyasztás előtt nincs befagyasztott adat');
  ell(!gas.sheets['Rekord fagyasztás'] || gas.sheets['Rekord fagyasztás'].d.length < 2, 'előtte nem ír a lapra');
  const elotte = osszeg(d);
  Date.now = () => FAGY + 60e3;
  d = p({ muvelet: 'pipelineOsszesito', token: A, friss: true });
  ell(d.rekordFagy && d.rekordFagy.fagy === '2026-12-19T19:00:00Z', 'fagyasztás után megjön a mentett állapot');
  ell(fagyOsszeg(d.rekordFagy) === elotte, 'a mentett ES egyezik a fagyasztáskori állással (' + elotte + ')');
  // utólag beírt ES
  E.ss.getSheetByName('Teszt Mária').getRange(2, 28).setValue(50);
  d = p({ muvelet: 'pipelineOsszesito', token: A, friss: true });
  ell(osszeg(d) === elotte + 50, 'az élő adat (Ügyfeleim) frissül');
  ell(fagyOsszeg(d.rekordFagy) === elotte, 'a befagyasztott rekord nem változik');
  gas.post({ muvelet: 'feladatEmlekezteto' });
  ell(gas.sheets['Rekord fagyasztás'].d.length === 2, 'nem ír felül, egy mentés marad');
} finally { Date.now = valodi; }
console.log(process.exitCode ? '❌ hiba' : '✅ ' + ok + ' ellenőrzés rendben');
