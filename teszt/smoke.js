/*
 * Automatikus ellenőrzés (minden élesítés előtt fut a GitHubon, de helyben is: node teszt/smoke.js).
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
p({ muvelet: 'vezetojeloltiUj', token: A, munkatars_id: id('Teszt Mária'), szint: 'R2' });
p({ muvelet: 'vezetojeloltiAlkalom', token: A, alkalom: { datum: '2026-12-10', cim: 'Toborzási technikák', resztvevok: [id('Teszt Mária'), 'nincs-ilyen'], tortent: 'Híd gyakorlás\npárban', kritika: 'Gyorsabb legyen', anyagok: 'Bemutatkozó szöveg', hatarido: '2026-12-17' } });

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
  await ctx.route(/script\.google(usercontent)?\.com/, rt => {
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

(async () => {
  const b = await chromium.launch();
  // főoldal, minden fül
  const pg = await oldal(b, 'főoldal', A);
  await pg.goto('http://teszt.local/index.html'); await pg.waitForSelector('[data-n]', { timeout: 20000 }); await pg.waitForTimeout(1500);
  const fulek = await pg.locator('#controls [data-n]').evaluateAll(l => l.map(x => x.dataset.n));
  for (const n of fulek) { await pg.click('#controls [data-n="' + n + '"]'); await pg.waitForTimeout(1200); await ellenoriz(pg, 'főoldal / ' + n); }
  for (const al of ['negyedev', 'prezi', 'elemzes']) { await pg.click('#controls [data-n="pipeline"]'); await pg.waitForTimeout(400); const g = pg.locator('[data-plal="' + al + '"]'); if (await g.count()) { await g.click(); await pg.waitForTimeout(800); await ellenoriz(pg, 'főoldal / eredményjelző / ' + al); } }
  if (await pg.locator('#controls [data-n="vjelolt"]').count()) {
    await pg.click('#controls [data-n="vjelolt"]'); await pg.waitForTimeout(1000);
    await pg.click('[data-vje-mod="alkalmak"]'); await pg.waitForTimeout(400);
    if (!(await pg.locator('.vje-alk:has-text("Toborzási technikák"):has-text("Teszt Mária")').count())) hiba('vezetőjelölti / alkalmak', 'nem látszik a rögzített alkalom');
    await ellenoriz(pg, 'főoldal / vezetőjelölti / alkalmak');
    await pg.click('#vjeAlkUj'); await pg.fill('[data-vje-v="cim"]', 'Prezi tartás'); await pg.fill('[data-vje-v="kritika"]', 'Jó tempó');
    await pg.check('[data-vje-rv]'); await pg.click('#vjeAlkMent'); await pg.waitForTimeout(800);
    if (await pg.locator('.vje-alk').count() !== 2 || !(await pg.locator('.vje-alk:has-text("Prezi tartás"):has-text("Jó tempó")').count())) hiba('vezetőjelölti / alkalmak', 'az új alkalom mentése nem jelent meg');
    const sv = gas.post({ muvelet: 'vezetojeloltiOsszes', token: A });
    if (!sv.alkalmak || sv.alkalmak.length !== 2 || sv.alkalmak[0].resztvevok.length !== 1) hiba('vezetőjelölti / alkalmak', 'a szerveren nem jó: ' + JSON.stringify(sv.alkalmak));
    await pg.click('[data-vje-mod="kartya"]'); await pg.waitForTimeout(300); await pg.click('[data-vje-ny="0"]'); await pg.waitForTimeout(300);
    if (!(await pg.locator('.vje-reszlet:has-text("Alkalmak (2)")').count())) hiba('vezetőjelölti / kártya', 'a személy alkalmai nem látszanak');
    await ellenoriz(pg, 'főoldal / vezetőjelölti / kártya alkalmakkal');
  }
  if (await pg.locator('#vzGomb:not([hidden])').count()) { await pg.click('#vzGomb'); await pg.waitForTimeout(1200); await ellenoriz(pg, 'főoldal / vezetői tábla'); }
  // Munkatársak oldal: admin és munkatárs
  for (const [nev, tok] of [['munkatársak (admin)', A], ['munkatársak (munkatárs)', K]]) {
    const sp = await oldal(b, nev, tok, { szb_ful: 'pipeline' });
    await sp.goto('http://teszt.local/szb.html'); await sp.waitForTimeout(2500);
    const mt0 = sp.locator('[data-id], .mt').first(); if (await mt0.count()) { await mt0.click().catch(() => {}); await sp.waitForTimeout(1500); }
    for (const f of ['pipeline', 'szb']) {
      const fg = sp.locator('[data-ful="' + f + '"]').first(); if (!(await fg.count())) continue;
      await fg.click(); await sp.waitForTimeout(1200);
      const mag = await sp.locator('.fulek').first().evaluate(e => e.getBoundingClientRect().height).catch(() => 0);
      if (mag > 140) hiba(nev + ' / ' + f, 'a fülsor szétesett (' + Math.round(mag) + ' px magas)');
      await ellenoriz(sp, nev + ' / ' + f);
    }
  }
  // Ügyfélkereső (admin)
  { const uk = await oldal(b, 'ügyfélkereső', A, {}); await uk.goto('http://teszt.local/szb.html'); await uk.waitForTimeout(2000);
    await uk.fill('#ugyfelKereso', 'ugyfel'); await uk.waitForTimeout(2000);
    if (!(await uk.locator('.uk-t').count())) hiba('ügyfélkereső', 'nincs találat az ékezet nélküli „ugyfel” keresésre');
    await ellenoriz(uk, 'munkatársak / ügyfélkereső'); }
  // Telefonparty
  const tp = await oldal(b, 'telefonparty', A);
  await tp.goto('http://teszt.local/telefonparty.html'); await tp.waitForTimeout(2500); await ellenoriz(tp, 'telefonparty');
  await b.close();
  if (hibak.length) { console.log('\n❌ ' + hibak.length + ' hiba – az élesítést meg kell állítani:\n' + hibak.map(h => ' - ' + h).join('\n')); process.exit(1); }
  console.log('\n✅ Minden ellenőrzés rendben.');
})().catch(e => { console.error('❌ A teszt elakadt:', e.message); process.exit(1); });
