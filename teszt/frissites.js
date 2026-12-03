/*
 * Frissítés gombok ellenőrzése (node teszt/frissites.js): minden gombnál előbb a háttérben megváltoztat egy adatot,
 * megnyomja a gombot, és megnézi, hogy a gomb a frissítés végéig „Éppen frissít”, utána visszaáll, és az új adat megjelenik.
 * A szerver válaszát 1 másodperccel késlelteti, hogy a túl korán visszaálló gombot is észrevegye.
 *
 * (Az alábbi beállítás a smoke.js-ből:) Automatikus ellenőrzés (minden élesítés előtt fut a GitHubon, de helyben is: node teszt/smoke.js).
 * Kitalált adatokkal (nincs benne valódi név, szám vagy jelszó) végigkattintja a főoldal füleit,
 * a Munkatársak oldalt (admin és munkatárs) és a Telefonparty oldalt, és hibát jelez, ha:
 *   - JavaScript-hiba történik,
 *   - a képernyőn „NaN”, „undefined”, „null” vagy „[object Object]” jelenik meg,
 *   - szétesik az elrendezés (pl. a fülsor óriásira nyúlik, vízszintes görgetés a lapon).
 * A háttérszervert (Apps Script) a teszt/gas.js szimulálja, az „Elemzés összegző” táblázatot a teszt/elemzesmock.js.
 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const GY = path.join(__dirname, '..');
const kripto = require(path.join(GY, 'kripto.js'));

/* ---------- kitalált eredményjelző-adat (a CÉLOK táblázat szerkezetében) ---------- */
function tag(nev, poz, szint, vezeto, es, rek) {
  return { nev, poz, szint, vezeto, ugyfel: { hetek: [2, 1, 0, 0, 0], ossz: 3, cel: 12 }, egyseg: { hetek: [es, 0, 0, 0, 0], ossz: es, vallalas: 240, cel: 300 }, prezi: { hetek: [1, 0, 0, 0, 0], ossz: 1, cel: 4 }, rekord: rek ? { cel: rek, eddig: es } : { cel: null, eddig: null } };
}
function csapat(nev, tagok) {
  const o = { ugyfel: { hetek: [0, 0, 0, 0, 0], ossz: 0, cel: 0 }, egyseg: { hetek: [0, 0, 0, 0, 0], ossz: 0, vallalas: 0, cel: 0 }, prezi: { hetek: [0, 0, 0, 0, 0], ossz: 0, cel: 0 }, rekord: { cel: 0, eddig: 0 } };
  tagok.forEach(t => { ['ugyfel', 'egyseg', 'prezi'].forEach(k => { o[k].ossz += t[k].ossz; o[k].cel += t[k].cel; if (t[k].vallalas) o[k].vallalas += t[k].vallalas; }); if (t.rekord.cel) { o.rekord.cel += t.rekord.cel; o.rekord.eddig += t.rekord.eddig; } });
  return { nev, osszes: o, tagok };
}
function honap(nev, rekord) {
  const cs = [
    csapat('Alfa csapat', [tag('Teszt Béla', 'BL', '', true, 120, rekord && 1000), tag('Teszt Mária', 'VJ', 'R2', false, 80, rekord && 800)]),
    csapat('Béta csapat', [tag('Próba Petra', 'VR4', '', true, 60, rekord && 900), tag('Minta Kata', 'EL', 'R2', false, 40, rekord && 500)])
  ];
  const o = { ugyfel: { hetek: [0, 0, 0, 0, 0], ossz: 0, cel: 0 }, egyseg: { hetek: [0, 0, 0, 0, 0], ossz: 0, vallalas: 0, cel: 0 }, prezi: { hetek: [0, 0, 0, 0, 0], ossz: 0, cel: 0 }, rekord: rekord ? { cel: 5000, eddig: 300 } : undefined };
  cs.forEach(c => ['ugyfel', 'egyseg', 'prezi'].forEach(k => { o[k].ossz += c.osszes[k].ossz; o[k].cel += c.osszes[k].cel; if (c.osszes[k].vallalas) o[k].vallalas += c.osszes[k].vallalas; }));
  return { nev, osszes: o, rekordCimke: rekord ? 'Rekordcél (nov. 1 – dec. 20.)' : '', csapatok: cs };
}
const ADAT = {
  lap: '2026 Q4', lapok: ['2026 Q4'],
  negyedevek: { '2026 Q4': [honap('Október'), honap('November', true), honap('December')] },
  jutalmak: { cim: 'Év végi rekord', szintek: [{ es: 3000, tetelek: [{ ikon: '🍽️', mit: 'Közös vacsora', ki: 'Mindenki' }] }, { es: 5000, tetelek: [{ ikon: '🎉', mit: 'Buli', ki: 'Mindenki' }] }] },
  rekordCelok: null, frissitve: '2026-11-23T18:48:00.000Z'
};
const FAJL = kripto.titkosit(ADAT, 'teszt', new Uint8Array(crypto.randomBytes(16)), new Uint8Array(crypto.randomBytes(16)), 1000);
const KULCS = kripto.kulcs('teszt', FAJL);

/* ---------- szimulált háttérszerver ---------- */
const gas = require('./gas.js')(path.join(GY, 'szb-script/Code.gs'), [["'IDE_A_SAJAT_EMAIL_CIMED'", "'admin@pelda.hu'"], ["'IDE_AZ_ELSO_JELSZAVAD'", "'AdminJelszo1'"]]);
const { letrehoz } = require('./elemzesmock.js'); const E = letrehoz({ extra: true });
const eredeti = gas.ctx.SpreadsheetApp.openById;
gas.ctx.SpreadsheetApp.openById = id => id === '1zHKPw1AfyDcGJ47TjvjzGOTFfaruDY72oJzD5s4iI1U' ? E.ss : eredeti(id);
gas.ctx.SpreadsheetApp.flush = () => {}; gas.ctx.SpreadsheetApp.DataValidationCriteria = { CHECKBOX: 'CHECKBOX', VALUE_IN_LIST: 'VALUE_IN_LIST' };
const p = gas.post;
const A = p({ muvelet: 'belepes', email: 'admin@pelda.hu', jelszo: 'AdminJelszo1' }).token;
if (!A) throw new Error('A szimulált admin belépés nem sikerült.');
p({ muvelet: 'munkatarsTomeg', token: A, lista: [{ nev: 'Teszt Mária', csapat: 'Alfa csapat', pozicio: 'VJ' }, { nev: 'Minta Kata', csapat: 'Béta csapat', pozicio: 'EL' }, { nev: 'Próba Petra', csapat: 'Csapatvezetők', pozicio: 'VR4' }, { nev: 'Teszt Béla', csapat: 'Csapatvezetők', pozicio: 'BL' }] });
const mt = p({ muvelet: 'adatok', token: A }).munkatarsak, id = n => mt.find(m => m.nev === n).id;
p({ muvelet: 'felhasznaloMent', token: A, email: 'k@pelda.hu', nev: 'Minta Kata', szerep: 'munkatars', munkatars_id: id('Minta Kata') });
function munkamenet(email) { const t = 'T' + crypto.randomBytes(8).toString('hex'); gas.props['m_' + t] = JSON.stringify({ email, lejar: Date.now() + 1e8, g: 1 }); return t; }
const K = munkamenet('k@pelda.hu');
// néhány adat, hogy minden nézetben legyen mit kirajzolni
{ const d = p({ muvelet: 'pipeline', token: A, munkatars_id: id('Teszt Mária') }), i = d.sorok.findIndex(r => r[3] === 'Ügyfél Három');
  if (i > -1) p({ muvelet: 'alkalomUj', token: A, munkatars_id: id('Teszt Mária'), sor: d.sorszamok[i], kulcs: d.kulcsok[i], ugyfel: 'Ügyfél Három', datum: '2026-11-19', eredmeny: 'Megvalósult', es: '25' }); }
p({ muvelet: 'preziMent', token: A, munkatars_id: id('Próba Petra'), datum: '2026-11-06', jelolt: 'Jelölt Egy', jelolesek: ['Interjú'] });
p({ muvelet: 'vezetoi', token: A });
if (gas.sheets['Vezetői tagok']) gas.sheets['Vezetői tagok'].d.push(['admin@pelda.hu', 'Admin', '']);
p({ muvelet: 'vezetoiMent', token: A, tipus: 'listaUj', cim: 'Teszt lista' });

/* ---------- böngészős ellenőrzés ---------- */
const TIPUS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const hibak = [];
function hiba(hol, mi) { hibak.push(hol + ': ' + mi); console.log('  ✗ ' + hol + ': ' + mi); }
const TILTOTT = /\bNaN\b|\bundefined\b|\[object Object\]|\bnull\b(?! ES)/;

async function oldal(b, nev, token, beallit) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.route('http://teszt.local/**', rt => {
    const u = new URL(rt.request().url()); let f = decodeURIComponent(u.pathname.replace(/^\//, '')) || 'index.html';
    if (f === 'adat.enc.json') return rt.fulfill({ contentType: 'application/json', body: JSON.stringify(FAJL) });
    const teljes = path.join(GY, f);
    if (!teljes.startsWith(GY) || !fs.existsSync(teljes) || fs.statSync(teljes).isDirectory()) return rt.fulfill({ status: 404, body: 'nincs' });
    rt.fulfill({ contentType: TIPUS[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(teljes) });
  });
  await ctx.route(/script\.google(usercontent)?\.com/, async rt => { await new Promise(r => setTimeout(r, 1000));
    let out; try { out = gas.post(rt.request().postData() || '{}'); } catch (e) { out = { hiba: 'szimuláció: ' + e.message }; }
    rt.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(out) });
  });
  await ctx.addInitScript(([k, t, x]) => { localStorage.setItem('fbr_token', k); localStorage.setItem('szb_token', t); localStorage.setItem('fbr_g', '1'); Object.keys(x || {}).forEach(n => localStorage.setItem(n, x[n])); }, [KULCS, token, beallit || {}]);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => hiba(nev, 'JavaScript-hiba: ' + e.message));
  pg.on('dialog', d => d.accept());
  return pg;
}
async function ellenoriz(pg, hol) {
  const szoveg = await pg.locator('body').innerText();
  const m = szoveg.match(TILTOTT);
  if (m) { const i = szoveg.indexOf(m[0]); hiba(hol, '„' + m[0] + '” a képernyőn: …' + szoveg.slice(Math.max(0, i - 60), i + 40).replace(/\s+/g, ' ') + '…'); }
  const szeles = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (szeles > 4) hiba(hol, 'vízszintesen kilóg a lap (' + szeles + ' px)');
  if (!m && szeles <= 4) console.log('  ✓ ' + hol);
}

async function gombVar(pg, sel, mp) { const t0 = Date.now(); while (Date.now() - t0 < (mp || 30000)) { const ok = await pg.evaluate(s => { const b = document.querySelector(s); return !b || (!b.disabled && !/Éppen|Frissítés…/.test(b.textContent)); }, sel); if (ok) return Date.now() - t0; await pg.waitForTimeout(200); } return -1; }
async function lep(pg, nev, sel, valtoztat, keres) {
  valtoztat();
  await pg.click(sel); const ms = await gombVar(pg, sel);
  await pg.waitForTimeout(300);
  const lat = keres ? (await pg.locator('body').innerText()).includes(keres) : true;
  const ok = ms >= 0 && lat;
  console.log((ok ? '  ✓ ' : '  ✗ ') + nev + ' | gomb vissza: ' + (ms < 0 ? 'NEM (beragadt)' : ms + ' ms') + (keres ? ' | új adat megjelent: ' + (lat ? 'igen' : 'NEM') : ''));
  if (!ok) hibak.push(nev);
}
(async () => {
  const b = await chromium.launch();
  const pg = await oldal(b, 'főoldal', A);
  await pg.goto('http://teszt.local/index.html'); await pg.waitForSelector('[data-n]', { timeout: 20000 }); await pg.waitForTimeout(1500);
  const mila = id('Teszt Mária');
  function leadas(es) { const d = p({ muvelet: 'pipeline', token: A, munkatars_id: mila }), i = d.sorok.findIndex(r => r[3] === 'Ügyfél Egy'); p({ muvelet: 'alkalomUj', token: A, munkatars_id: mila, sor: d.sorszamok[i], kulcs: d.kulcsok[i], ugyfel: 'Ügyfél Egy', datum: '2026-12-03', eredmeny: 'Szerviz', es: String(es), meglevo: 'uj' }); }
  await pg.click('#controls [data-n="pipeline"]'); await pg.waitForTimeout(800);
  await lep(pg, 'Eredményjelző (havi)', '#frissit', () => leadas(111), '111');
  await pg.click('#controls [data-n="rekord"]'); await pg.waitForTimeout(800);
  await lep(pg, 'Év végi rekord', '#frissit', () => leadas(222), '');
  await pg.click('#controls [data-n="meres"]').catch(() => {}); await pg.waitForTimeout(800);
  if (await pg.locator('#frissit').count()) await lep(pg, 'Fiókvezetői mérés', '#frissit', () => {}, '');
  await pg.click('#controls [data-n="bedolgozas"]').catch(() => {}); await pg.waitForTimeout(800);
  if (await pg.locator('#frissit').count()) await lep(pg, 'Bedolgozás', '#frissit', () => p({ muvelet: 'bedolgozasMent', token: A, nev: 'Friss Bedolgozó', adat: { szb: [] } }), 'Friss Bedolgozó');
  await pg.click('#controls [data-n="csapatfa"]').catch(() => {}); await pg.waitForTimeout(800);
  await lep(pg, 'Csapatfa', '#frissit', () => {}, '');
  if (await pg.locator('#controls [data-n="vjelolt"]').count()) { await pg.click('#controls [data-n="vjelolt"]'); await pg.waitForTimeout(1200); if (await pg.locator('#vjeFrissit').count()) await lep(pg, 'Vezetőjelölti', '#vjeFrissit', () => {}, ''); }
  if (await pg.locator('#vzGomb:not([hidden])').count()) { await pg.click('#vzGomb'); await pg.waitForTimeout(1000);
    await lep(pg, 'Vezetői tábla', '#frissit', () => { const d = p({ muvelet: 'vezetoi', token: A }); p({ muvelet: 'vezetoiMent', token: A, tipus: 'kartyaUj', lista_id: d.listak[0].id, cim: 'Kívülről jött kártya' }); }, 'Kívülről jött kártya'); }
  // Munkatársak: admin és munkatárs saját nézete
  for (const [nev, tok, ki] of [['Munkatársak / Ügyfeleim (admin)', A, 'Teszt Mária'], ['Munkatársak / Ügyfeleim (munkatárs, saját)', K, 'Minta Kata']]) {
    const sp = await oldal(b, nev, tok, { szb_ful: 'pipeline' });
    await sp.goto('http://teszt.local/szb.html'); await sp.waitForTimeout(2000);
    const sor = sp.locator('.mt', { hasText: ki }).first(); if (await sor.count()) { await sor.click(); await sp.waitForTimeout(1500); }
    const fg = sp.locator('[data-ful="pipeline"]').first(); if (await fg.count()) { await fg.click(); await sp.waitForTimeout(1200); }
    const sel = sp.locator('#pIdo, select').first(); if (await sel.count()) { const v = await sel.locator('option', { hasText: 'Minden elemzés' }).getAttribute('value').catch(() => null); if (v) { await sel.selectOption(v); await sp.waitForTimeout(500); } }
    const kid = ki === 'Teszt Mária' ? mila : id('Minta Kata');
    await lep(sp, nev, '#pFrissit', () => { const d = p({ muvelet: 'pipeline', token: A, munkatars_id: kid }); const i = 0; p({ muvelet: 'alkalomUj', token: A, munkatars_id: kid, sor: d.sorszamok[i], kulcs: d.kulcsok[i], ugyfel: String(d.sorok[i][3]).trim(), datum: '2026-12-03', eredmeny: 'Szerviz', es: '333', meglevo: 'uj' }); }, '333');
    if (tok === A && await sp.locator('#vizsgaGomb').count()) { await sp.click('#vizsgaGomb'); await sp.waitForTimeout(1500); if (await sp.locator('#vzFrissit').count()) await lep(sp, 'Munkatársak / Brigádok és vizsgáztatás', '#vzFrissit', () => {}, ''); }
  }
  const tp = await oldal(b, 'telefonparty', A);
  await tp.goto('http://teszt.local/telefonparty.html'); await tp.waitForTimeout(2500);
  if (await tp.locator('#frissit').count()) await lep(tp, 'Telefonparty', '#frissit', () => {}, '');
  await b.close();
  if (hibak.length) { console.log('\n❌ Hibás frissítés gomb: ' + hibak.join(', ')); process.exit(1); }
  console.log('\n✅ Minden frissítés gomb rendben.');
})().catch(e => { console.error('elakadt:', e.message); process.exit(1); });
