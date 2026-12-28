// Új munkatárs: az Elemzés összegzőben automatikusan saját lapot kap a „Sablon”-ból, a már rögzített tanácsadásokkal kitöltve.
const path = require('path'), GY = path.join(__dirname, '..');
const gas = require(GY + '/teszt/gas.js')(path.join(GY, 'szb-script/Code.gs'), [["'IDE_A_SAJAT_EMAIL_CIMED'", "'admin@pelda.hu'"], ["'IDE_AZ_ELSO_JELSZAVAD'", "'AdminJelszo1'"]]);
const { letrehoz, FORM, KEZI } = require(GY + '/teszt/elemzesmock.js'); const E = letrehoz({ sablon: true });
const eredeti = gas.ctx.SpreadsheetApp.openById;
gas.ctx.SpreadsheetApp.openById = id => id === '1zHKPw1AfyDcGJ47TjvjzGOTFfaruDY72oJzD5s4iI1U' ? E.ss : eredeti(id);
gas.ctx.SpreadsheetApp.flush = () => {}; gas.ctx.SpreadsheetApp.DataValidationCriteria = { CHECKBOX: 'CHECKBOX', VALUE_IN_LIST: 'VALUE_IN_LIST' };
gas.ctx.SpreadsheetApp.Dimension = { ROWS: 'ROWS' };
const p = b => { const r = gas.post(b); if (r.hiba) throw new Error(b.muvelet + ': ' + r.hiba); return r; };
let ok = 0; const ell = (f, m) => { if (!f) { console.log('✗ ' + m); process.exitCode = 1; } else { ok++; console.log('✓ ' + m); } };
const A = p({ muvelet: 'belepes', email: 'admin@pelda.hu', jelszo: 'AdminJelszo1' }).token;
p({ muvelet: 'munkatarsTomeg', token: A, lista: [{ nev: 'Teszt Mária', csapat: 'Alfa csapat', pozicio: 'VJ' }, { nev: 'Új Ember', csapat: 'Alfa csapat', pozicio: 'Gyak' }] });
const mt = p({ muvelet: 'adatok', token: A }).munkatarsak, uj = mt.find(m => m.nev === 'Új Ember'), mari = mt.find(m => m.nev === 'Teszt Mária');
const sor = (n, u) => { const r = FORM.map(() => ''); r[0] = new Date(2026, 11, n, 10, 0, 0); r[1] = 'Új Ember'; r[3] = u; return r; };
E.osszes.d.push(sor(10, 'Kliens A'), sor(11, 'Kliens B'));
const lapNevek = () => E.lapok.map(l => l.getName());
// 1. Sablon kikapcsolva: nincs saját lap, a tanácsadás így is rögzül (Utókövetés)
E.sablonAktiv = false;
let pl = p({ muvelet: 'pipeline', token: A, munkatars_id: uj.id });
ell(!pl.sajatLap && pl.sorok.length === 2, 'saját lap nélkül is látszik a 2 ügyfél');
const i = pl.sorok.findIndex(r => r[3] === 'Kliens A');
p({ muvelet: 'alkalomUj', token: A, munkatars_id: uj.id, sor: pl.sorszamok[i], kulcs: pl.kulcsok[i], ugyfel: 'Kliens A', datum: '2026-12-12', eredmeny: 'Megvalósult', es: '384' });
ell(!lapNevek().includes('Új Ember'), 'kikapcsolt sablonnál nem jött létre lap (és nem lett hiba)');
// 2. Sablon elérhető: a következő megnyitáskor létrejön a lap, kitöltve
E.sablonAktiv = true;
pl = p({ muvelet: 'pipeline', token: A, munkatars_id: uj.id, friss: true });
ell(lapNevek().filter(n => n === 'Új Ember').length === 1, 'létrejött az „Új Ember” lap');
ell(pl.sajatLap && pl.forras === 'Új Ember' && pl.sorok.length === 2, 'az Ügyfeleim a saját lapból olvas (2 ügyfél)');
const sz = Object.values(E.szemelyes).find(x => x.nev === 'Új Ember');
ell(sz.keplet === "=QUERY('Összes'!A:V; \"SELECT * WHERE B = 'Új Ember'\"; 1)", 'A1 képlet: ' + sz.keplet);
const iMeg = KEZI.findIndex(h => /megval/i.test(h)), iEs = KEZI.findIndex(h => /megkötött es/i.test(h));
const sA = pl.sorok.findIndex(r => r[3] === 'Kliens A') + 1, sB = pl.sorok.findIndex(r => r[3] === 'Kliens B') + 1;
ell(sz.kezi[sA] && sz.kezi[sA][iMeg] === true && sz.kezi[sA][iEs] === 384, 'Kliens A: TA megvalósult ✓, 384 ES pótolva');
ell(!sz.kezi[sB] || (!sz.kezi[sB][iMeg] && !sz.kezi[sB][iEs]), 'Kliens B érintetlen');
// 3. ismételt megnyitás: nem jön létre újabb lap; meglévő munkatárs lapja nem változik
p({ muvelet: 'pipeline', token: A, munkatars_id: uj.id, friss: true }); p({ muvelet: 'pipeline', token: A, munkatars_id: mari.id, friss: true });
ell(lapNevek().filter(n => n === 'Új Ember').length === 1 && lapNevek().filter(n => n === 'Teszt Mária').length === 1, 'nincs dupla lap');
// 4. új tanácsadás már a saját lapra íródik
pl = p({ muvelet: 'pipeline', token: A, munkatars_id: uj.id });
const j = pl.sorok.findIndex(r => r[3] === 'Kliens B');
p({ muvelet: 'alkalomUj', token: A, munkatars_id: uj.id, sor: pl.sorszamok[j], kulcs: pl.kulcsok[j], ugyfel: 'Kliens B', datum: '2026-12-13', eredmeny: 'Megvalósult', es: '50' });
ell(sz.kezi[sB][iEs] === 50 && sz.kezi[sB][iMeg] === true, 'új tanácsadás a saját lapra írt (50 ES)');
// 5. új ügyfél felvétele az oldalról: a kézi mezők a lapon a jó sorba kerülnek
const kez = (pl, re) => pl.fejlec.findIndex(h => re.test(h));
pl = p({ muvelet: 'pipeline', token: A, munkatars_id: uj.id, friss: true });
const iTe = kez(pl, /teendő/i), iUg = kez(pl, /ügyfél neve/i);
let v = p({ muvelet: 'pipelineUj', token: A, munkatars_id: uj.id, mezok: [{ o: iUg, ertek: 'Kliens C' }, { o: iTe, ertek: 'C teendő' }] });
pl = p({ muvelet: 'pipeline', token: A, munkatars_id: uj.id, friss: true });
let c = pl.sorok.find(r => r[iUg] === 'Kliens C');
ell(!v.figyelem && c && c[iTe] === 'C teendő', 'új ügyfél: a teendő a saját sorában (' + (v.figyelem || 'ok') + ')');
// 6. átvett ügyfelekkel összefűzött lap (mint Andreánál): kilépett munkatárs sorai felül, az átvevőé alul
const at = mt.find(m => m.nev === 'Teszt Mária'), mSz = E.szemelyes['Teszt Mária'];
E.osszes.d.push(sor(14, 'Kilépett Egy').map((x, k) => k === 1 ? 'Kilépett Kolléga' : x), sor(15, 'Kilépett Kettő').map((x, k) => k === 1 ? 'Kilépett Kolléga' : x));
mSz.qnev = ['Kilépett Kolléga', 'Teszt Mária'];
mSz.keplet = "={QUERY('Összes'!A:V; \"SELECT * WHERE B = 'Kilépett Kolléga'\"; 1); QUERY('Összes'!A:V; \"SELECT * WHERE B = 'Teszt Mária'\"; 0)}";
const regiKezi = mSz.kezi.slice(1); mSz.kezi = [mSz.kezi[0], KEZI.map(() => ''), KEZI.map(() => '')].concat(regiKezi);
pl = p({ muvelet: 'pipeline', token: A, munkatars_id: at.id, friss: true });
const elotte = pl.sorok.length;
v = p({ muvelet: 'pipelineUj', token: A, munkatars_id: at.id, mezok: [{ o: iUg, ertek: 'Mária Új Ügyfele' }, { o: iTe, ertek: 'M teendő' }] });
pl = p({ muvelet: 'pipeline', token: A, munkatars_id: at.id, friss: true });
c = pl.sorok.find(r => r[iUg] === 'Mária Új Ügyfele');
ell(pl.sorok.length === elotte + 1 && !v.figyelem && c && c[iTe] === 'M teendő', 'összefűzött lap: az új ügyfél a lap aljára, a teendő a saját sorában');
ell(E.osszes.d.slice(1).filter(r => r[3] === 'Mária Új Ügyfele')[0][1] === 'Teszt Mária', 'összefűzött lap: az új sor az átvevő nevén került az Összes lapra');
console.log(ok + ' rendben');
