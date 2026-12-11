// Közös elemzés (bedolgozás) → a betanuló Ügyfeleim-je; duplikáció-törlés. Kitalált adatokkal.
const path = require('path'), GY = path.join(__dirname, '..');
const gas = require(GY + '/teszt/gas.js')(path.join(GY, 'szb-script/Code.gs'), [["'IDE_A_SAJAT_EMAIL_CIMED'", "'admin@pelda.hu'"], ["'IDE_AZ_ELSO_JELSZAVAD'", "'AdminJelszo1'"]]);
const { letrehoz } = require(GY + '/teszt/elemzesmock.js'); const E = letrehoz({ extra: true });
const eredeti = gas.ctx.SpreadsheetApp.openById;
gas.ctx.SpreadsheetApp.openById = id => id === '1zHKPw1AfyDcGJ47TjvjzGOTFfaruDY72oJzD5s4iI1U' ? E.ss : eredeti(id);
gas.ctx.SpreadsheetApp.flush = () => {}; gas.ctx.SpreadsheetApp.DataValidationCriteria = { CHECKBOX: 'CHECKBOX', VALUE_IN_LIST: 'VALUE_IN_LIST' };
gas.ctx.SpreadsheetApp.Dimension = { ROWS: 'ROWS' };
const p = b => { const r = gas.post(b); if (r.hiba) throw new Error(b.muvelet + ': ' + r.hiba); return r; };
const A = p({ muvelet: 'belepes', email: 'admin@pelda.hu', jelszo: 'AdminJelszo1' }).token;
p({ muvelet: 'munkatarsTomeg', token: A, lista: [{ nev: 'Teszt Mária', csapat: 'Alfa csapat', pozicio: 'VJ' }, { nev: 'Minta Kata', csapat: 'Béta csapat', pozicio: 'EL' }] });
let ok = 0; const ell = (f, m) => { if (!f) { console.log('✗ ' + m); process.exitCode = 1; } else { ok++; console.log('✓ ' + m); } };
const O = E.osszes.d, sorai = n => O.slice(1).filter(r => r[1] === n);
const ures = () => ({ szb: [], elemzesek: [], ertekeles: {} });
// 1. új bedolgozás + elemzés
let d = p({ muvelet: 'bedolgozasMent', token: A, nev: 'Új Betanuló', adat: ures() });
const bid = d.lista.find(x => x.nev === 'Új Betanuló').id;
const adat = ures(); adat.elemzesek.push({ id: 'e1', nev: 'Kliens Egy', ajanlasok: '3', igenyek: 'Lakás kell', temak: { lakas: true, eu: true }, check: [true] });
adat.elemzesek.push({ nev: 'Régi Elemzés' }); // nincs id → nem kerül át
d = p({ muvelet: 'bedolgozasMent', token: A, id: bid, nev: 'Új Betanuló', adat });
let mt = p({ muvelet: 'adatok', token: A }).munkatarsak; const uj = mt.find(m => m.nev === 'Új Betanuló');
ell(uj, 'betanuló bekerült a Munkatársak közé');
ell(sorai('Új Betanuló').length === 1, 'egy ügyfélsor az Összes lapon');
let r = sorai('Új Betanuló')[0];
ell(r[3] === 'Kliens Egy' && r[8] === 3 && r[6] === 'Igen' && r[17] === 'Lakás, EÜ' && r[18] === 'Lakás kell', 'mezők: ' + JSON.stringify([r[3], r[8], r[6], r[17], r[18]]));
let pl = p({ muvelet: 'pipeline', token: A, munkatars_id: uj.id });
ell(pl.sorok.length === 1 && pl.sorok[0][3] === 'Kliens Egy', 'Ügyfeleim-ben látszik');
// 2. ismételt mentés: nincs új sor; átnevezés frissít
p({ muvelet: 'bedolgozasMent', token: A, id: bid, nev: 'Új Betanuló', adat });
ell(sorai('Új Betanuló').length === 1, 'ismételt mentés nem duplikál');
// a munkatárs átírja a telefonszámot/ajánlást → a vezető változtatása csak a saját mezőjét írja
r[8] = 7;
adat.elemzesek[0].nev = 'Kliens Egyes'; adat.elemzesek[0].igenyek = 'Lakás + nyugdíj';
p({ muvelet: 'bedolgozasMent', token: A, id: bid, nev: 'Új Betanuló', adat });
r = sorai('Új Betanuló')[0];
ell(r[3] === 'Kliens Egyes' && r[18] === 'Lakás + nyugdíj' && r[8] === 7, 'átnevezés + igény frissül, a munkatárs ajánlás-javítása megmarad');
ell(mt.filter(m => m.nev === 'Új Betanuló').length === 1 && p({ muvelet: 'adatok', token: A }).munkatarsak.filter(m => m.nev === 'Új Betanuló').length === 1, 'munkatárs nem duplikálódik');
// 3. a munkatárs is felviszi ugyanazt → a vezetőé törlődik
pl = p({ muvelet: 'pipeline', token: A, munkatars_id: uj.id });
const ui = pl.fejlec.findIndex(h => /ügyfél neve/i.test(h));
p({ muvelet: 'pipelineUj', token: A, munkatars_id: uj.id, mezok: [{ o: ui, ertek: 'Kliens Egyes' }, { o: pl.fejlec.findIndex(h => /telefonszám/i.test(h)), ertek: '06301112222' }] });
ell(sorai('Új Betanuló').length === 1 && sorai('Új Betanuló')[0][4] === '06301112222', 'duplikáció: a munkatárs sora maradt meg');
const bd = p({ muvelet: 'bedolgozasok', token: A }).lista.find(x => x.id === bid);
ell(bd.adat.elemzesek[0].nev === 'Kliens Egyes', 'a bedolgozásban az elemzés megmaradt');
p({ muvelet: 'bedolgozasMent', token: A, id: bid, nev: 'Új Betanuló', adat });
ell(sorai('Új Betanuló').length === 1, 'további mentés nem hozza vissza');
// 4. meglévő munkatárs (saját lappal), név becézve; már meglévő ügyfél → nem jön létre
d = p({ muvelet: 'bedolgozasMent', token: A, nev: 'Teszt Mári', adat: ures() });
const bid2 = d.lista.find(x => x.nev === 'Teszt Mári').id;
const a2 = ures(); a2.elemzesek.push({ id: 'x1', nev: 'ügyfél egy' }, { id: 'x2', nev: 'Közös Új', ajanlasok: '2' });
const elotte = sorai('Teszt Mária').length, kez = E.szemelyes['Teszt Mária'].kezi.map(x => x.slice());
p({ muvelet: 'bedolgozasMent', token: A, id: bid2, nev: 'Teszt Mári', adat: a2 });
ell(!p({ muvelet: 'adatok', token: A }).munkatarsak.some(m => m.nev === 'Teszt Mári'), 'becenévnél nem jön létre új munkatárs');
ell(sorai('Teszt Mária').length === elotte + 1 && sorai('Teszt Mária').some(r => r[3] === 'Közös Új'), 'csak az új ügyfél került át (a meglévő nem)');
// a munkatárs űrlapon felviszi a „Közös Új”-at → az Ügyfeleim megnyitásakor a vezetőé törlődik, a kézi cellák helyben maradnak
const kez2 = E.szemelyes['Teszt Mária'].kezi; const n0 = kez2.length;
kez2[elotte + 1] = [99, '', false, false, 'vezető sor kézi', '', false];   // a vezető sorához írt kézi adat
O.push((() => { const r = O[1].map(() => ''); r[0] = new Date(2026, 11, 11, 12); r[1] = 'Teszt Mária'; r[3] = 'Közös Új'; return r; })());
const tm = p({ muvelet: 'adatok', token: A }).munkatarsak.find(m => m.nev === 'Teszt Mária');
pl = p({ muvelet: 'pipeline', token: A, munkatars_id: tm.id, friss: true });
ell(sorai('Teszt Mária').filter(r => r[3] === 'Közös Új').length === 1, 'űrlapos duplikáció törölve');
ell(JSON.stringify(E.szemelyes['Teszt Mária'].kezi.slice(0, elotte + 1)) === JSON.stringify(kez.slice(0, elotte + 1)) && !E.szemelyes['Teszt Mária'].kezi.some(x => x && x[4] === 'vezető sor kézi'), 'saját lap kézi oszlopai rendben (a törölt sor kézi cellái mentek)');
ell(pl.sorok.filter(r => r[3] === 'Közös Új').length === 1, 'Ügyfeleim: egyszer látszik');
console.log(ok + ' rendben');
