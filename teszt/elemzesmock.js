// Szimulált „Elemzés összegző”: Összes lap + munkatárs lapok, amelyek A–V-je QUERY-ként az Összes-ből jön.
const FORM = ["Időbélyeg","Munkatárs:","Igényfelmérés vagy szerviz?","Ügyfél neve","Ügyfél telefonszáma","Le van hitelesítve?","Lett tanácsadás időpont?","Teljeskörű portál admin. kész?","Hány db. ajánlást kaptál?","Hány munkatársi ajánlást kaptál?","Ráfixáltál az ajánlásokra, hogy mikor fogod keresni?","Kapcsolati tőkébe felvitted az ajánlásokat?","Mi az ügyfél fő célja?","Mekkora a nettó jövedelme?","Mi a foglalkozása?","Hol van a bankszámlája?","Családi állapota ","Melyik témákat fejtetted ki?","Konkrét igény 1.:","Konkrét igény 2.:","Konkrét igény 3.: ","Konkrét igény 4.:"];
const KEZI = ["Egység kilátás","Min. ell. hívás","Ki van dolgozva?","Megvalósúlt?","Teendők","Megkötött ES ","CSOB beállítva, feltöltve?"];
const CHECK = { 2: true, 3: true, 6: true }; // kézi oszlopok közül jelölőnégyzet (index a KEZI-ben)
const fmt = d => d instanceof Date ? d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0') + '. ' + [d.getHours(), d.getMinutes(), d.getSeconds()].map(x => String(x).padStart(2, '0')).join(':') : (v => v === true ? 'TRUE' : v === false ? 'FALSE' : v == null ? '' : String(v))(d);
function urlapSor(ido, munk, ugyfel, extra) { const r = FORM.map(() => ''); if (urlapSor.extra) r.push(''); r[0] = ido; r[1] = munk; r[3] = ugyfel; r[4] = '06301234567'; Object.assign(r, extra || {}); return r; }
function letrehoz(opt) {
  let E;
  opt = opt || {}; urlapSor.extra = !!opt.extra; const OF = opt.extra ? FORM.concat(["Konkrét igény 5.:"]) : FORM;
  const osszes = { nev: 'Összes', d: [OF.slice()] };
  const t = (n) => new Date(2026, 10, n, 10, 0, 0);
  osszes.d.push(urlapSor(t(1), 'Teszt Mária', 'Ügyfél Egy', { 5: 'Igen', 12: 'Lakás' }));
  osszes.d.push(urlapSor(t(2), 'Minta Kata', 'Ügyfél Kettő', { 5: 'Nem' }));
  osszes.d.push(urlapSor(t(3), 'Teszt Mária', 'Ügyfél Három', { 8: '2' }));
  osszes.d.push(urlapSor(t(4), 'Teszt Mária', 'Ügyfél Négy'));
  osszes.d.push(urlapSor(t(4), 'Teszt Mária', 'Ügyfél Négy')); // szándékos duplikátum
  const szemelyes = {};
  ['Teszt Mária', 'Minta Kata'].forEach(nev => { szemelyes[nev] = { nev, qnev: nev, kezi: [KEZI.slice()] }; });
  szemelyes['Próba Petra'] = { nev: 'Próba Petra', qnev: 'Próba Peti', kezi: [KEZI.slice(), [8, '', true, false, '', '', false]] };
  osszes.d.push(urlapSor(t(5), 'Próba Peti', 'Petra Ügyfele'));
  szemelyes['Teszt Mária'].kezi.push([10, 'nem kell', false, true, 'Hívni', '', false], [0, '', false, false, '', '', false], [5, '', '', '', '', '', ''], ['', '', '', '', '', '', '']);
  szemelyes['Minta Kata'].kezi.push([3, 'no', true, false, 'x', '7', true]);
  function queryRows(nev) { const nevek = Array.isArray(nev) ? nev : [nev]; let o = [FORM.slice()]; nevek.forEach(n => { o = o.concat(osszes.d.slice(1).filter(r => r && r[1] === n).map(r => r.slice(0, FORM.length))); }); return o; }
  function LapO(lap, szemely) {
    const tabla = () => { if (!szemely) return lap.d; const q = queryRows(szemely.qnev); const n = Math.max(q.length, szemely.kezi.length); const out = []; for (let i = 0; i < n; i++) out.push((q[i] || FORM.map(() => '')).concat(szemely.kezi[i] || KEZI.map(() => ''))); return out; };
    const szel = () => szemely ? FORM.length + KEZI.length : OF.length;
    return {
      deleteRow(r) { if (szemely) throw new Error('saját lapon sor törlés!'); lap.d.splice(r - 1, 1); },
      getName: () => szemely ? szemely.nev : lap.nev, setName(n) { if (!szemely) throw new Error('setName'); if (lapok.some(l => l !== this && l.getName() === n)) throw new Error('foglalt név'); szemely.nev = n; return this; },
      isSheetHidden: () => false, showSheet() { return this; }, getLastRow: () => tabla().length, getLastColumn: () => szel(),
      getDataRange() { const t = tabla(); return { getDisplayValues: () => t.map(r => r.map(fmt)), getValues: () => t.map(r => r.slice()) }; },
      getRange(r, c, nr, nc) { nr = nr || 1; nc = nc || 1; const self = this;
        const get = (disp) => { const t = tabla(), o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (t[r - 1 + i] || [])[c - 1 + j]; row.push(disp ? fmt(v) : (v === undefined ? '' : v)); } o.push(row); } return o; };
        return { setFormula(f) { if (!szemely || r !== 1 || c !== 1) throw new Error('setFormula: ' + r + ',' + c); const t = [...f.matchAll(/B = '([^']+)'/g)].map(x => x[1]); szemely.qnev = t.length > 1 ? t : (t[0] || null); szemely.keplet = f; return this; },
          getValues: () => get(false), getValue: () => get(false)[0][0], getDisplayValues: () => get(true), deleteCells(dim) { if (!szemely) throw new Error('deleteCells csak saját lapon'); if (dim !== 'ROWS' || c - 1 !== FORM.length) throw new Error('rossz deleteCells: ' + dim + ' ' + c); szemely.kezi.splice(r - 1, nr); }, getFormula: () => szemely && r === 1 && c === 1 ? (szemely.keplet || "=QUERY('Összes'!A:V; \"SELECT * WHERE B = '" + szemely.qnev + "'\"; 1)") : '',
          getDataValidation: () => { if (szemely && c - 1 >= FORM.length && CHECK[c - 1 - FORM.length]) return { getCriteriaType: () => 'CHECKBOX', getCriteriaValues: () => [] }; return null; },
          setValue(v) {
            if (typeof v === 'string' && v[0] === '=') throw new Error('KÉPLET: ' + v);
            if (typeof v === 'string' && v[0] === "'") v = v.slice(1);
            if (szemely) { if (c - 1 < FORM.length) throw new Error('A QUERY-s A–V tartományba írt a szkript!'); szemely.kezi[r - 1] = szemely.kezi[r - 1] || KEZI.map(() => ''); szemely.kezi[r - 1][c - 1 - FORM.length] = v; }
            else { lap.d[r - 1] = lap.d[r - 1] || OF.map(() => ''); lap.d[r - 1][c - 1] = v; }
            return this; } }; } };
  }
  const lapok = [LapO(osszes, null), LapO(null, szemelyes['Teszt Mária']), LapO(null, szemelyes['Minta Kata']), LapO(null, szemelyes['Próba Petra'])];
  function Sima(nev) { const sh = { d: [], getName: () => nev, getLastRow() { let n = sh.d.length; while (n && !(sh.d[n - 1] || []).some(v => v !== '' && v != null)) n--; return n; }, getMaxRows: () => 1000, setFrozenRows() {}, deleteRow(r) { sh.d.splice(r - 1, 1); },
    getRange(r, c, nr, nc) { nr = nr || 1; nc = nc || 1; return {
      setValues(v) { v.forEach((row, i) => { sh.d[r - 1 + i] = sh.d[r - 1 + i] || []; row.forEach((x, j) => { if (typeof x === 'string' && /^=/.test(x)) throw new Error('KÉPLET: ' + x); sh.d[r - 1 + i][c - 1 + j] = typeof x === 'string' && x[0] === "'" ? x.slice(1) : x; }); }); return this; },
      getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(((sh.d[r - 1 + i] || [])[c - 1 + j]) ?? ''); o.push(row); } return o; },
      setFontWeight() { return this; }, setNumberFormat() { return this; } }; } }; return sh; }
  if (opt.sablon) {
    // „Sablon” lap: copyTo-val új saját lap (QUERY nélkül), a kézi fejléccel
    const sab = { getName: () => 'Sablon', copyTo() { if (!E.sablonAktiv) throw new Error('sablon kikapcsolva'); const sz = { nev: 'Sablon másolata', qnev: null, kezi: [KEZI.slice()] }; szemelyes['#' + Math.random()] = sz; const l = LapO(null, sz); lapok.push(l); return l; },
      getLastRow: () => 1, getLastColumn: () => 1, getRange() { return { getValues: () => [['']], getDisplayValues: () => [['']] }; } };
    lapok.push(sab);
  }
  const ss = { deleteSheet: l => { const i = lapok.indexOf(l); if (i > -1) lapok.splice(i, 1); }, getSheets: () => lapok, getSheetByName: n => lapok.find(l => l.getName() === n) || null, insertSheet: n => { const l = Sima(n); lapok.push(l); return l; } };
  E = { ss, osszes, szemelyes, lapok, sablonAktiv: true };
  return E;
}
module.exports = { letrehoz, FORM, KEZI };
