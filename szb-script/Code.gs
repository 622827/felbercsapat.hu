/**
 * Felber Kontroll SZB – Google Apps Script háttér a felbercsapat.hu/szb.html oldalhoz.
 *
 * A jegyzeteket, feladatokat és felhasználókat a „Felber Kontroll SZB” Google-táblázatba
 * menti (a tulajdonos Drive-ján). A belépés e-mail-címmel és jelszóval történik; a jelszavakat
 * csak sózott lenyomatként tárolja. Ki mit lát:
 *   admin     – minden munkatársat, és kezeli a felhasználókat
 *   vezeto    – a saját csapata munkatársait
 *   munkatars – csak a saját lapját
 *
 * Telepítés: szb-script/README.md
 * FONTOS: az ADMIN_* értékeket CSAK az Apps Script szerkesztőben írd be, a GitHubra ne.
 */

const ADMIN_EMAIL = 'IDE_A_SAJAT_EMAIL_CIMED';
const ADMIN_ELSO_JELSZO = 'IDE_AZ_ELSO_JELSZAVAD';
const ADMIN_NEV = 'Felber BL';
const TABLAZAT_ID = '1B2O2rRRkYUL2wUVTjNCba5mtNP_ZcOTHf8dQ4lZh9yM';
const MUNKAMENET_NAP = 60;

/* Google-belépés („Bejelentkezés Google-fiókkal”). Az OAuth-ügyfélazonosító nem titkos, a weboldalon is ugyanez szerepel
   (index.html: GOOGLE_CLIENT_ID). Ha meg van adva, a munkatársak csak a Google-fiókjukkal léphetnek be: a jelszavas belépés
   és a korábbi, jelszóval nyitott munkamenetek csak az adminnak maradnak meg (vészhelyzetre). Üresen a régi működés marad. */
const GOOGLE_CLIENT_ID = '999225694231-2mss6tomkc726fute26bc5krj9l94qb4.apps.googleusercontent.com';

/* Google-csoport szinkron: a csoport tagjai automatikusan felhasználók lesznek (óránként). */
const CSOPORT_EMAIL = 'felber-csapat@googlegroups.com';
const ELEMZES_TABLAZAT_ID = '1zHKPw1AfyDcGJ47TjvjzGOTFfaruDY72oJzD5s4iI1U'; // „Elemzés összegző” táblázat
const CELOK_TABLAZAT_ID = '1O0ujAN7klANbmvpnF_FuFJ-KdDyf6lChshpWTziMZSk'; // „Felber BL - CÉLOK”: ki vezető, ki munkatárs
const URLAP_ID = '1LKzv6g0VT0nYZORCfdtgoPSjRPE7yWZSRVJfcWAu0wM'; // az „Elemzés összegző” Google Űrlap (a lépésenkénti felvételhez)
const UTOKOVETES_FEJ = ['id', 'munkatars_id', 'ugyfel', 'kulcs', 'datum', 'eredmeny', 'es', 'jegyzet', 'rogzitve', 'szerzo'];

const LAPOK = {
  'Felhasználók': ['email', 'nev', 'szerep', 'munkatars_id', 'csapat', 'jelszo_hash', 'so', 'aktiv', 'letrehozva'],
  'Munkatársak': ['id', 'nev', 'csapat', 'pozicio', 'sorrend', 'aktiv', 'felettes'],
  'Jegyzetek': ['id', 'munkatars_id', 'datum', 'szoveg', 'mentve', 'szerzo', 'modositva'],
  'Feladatok': ['id', 'munkatars_id', 'szoveg', 'hatarido', 'kesz', 'letrehozva', 'kesz_ido', 'szerzo', 'emlekezteto'],
  'Telefonpartyk': ['id', 'nev', 'datum', 'helyek', 'letrehozva', 'szerzo'],
  'Telefonparty': ['party_id', 'kulcs', 'nev', 'csapat', 'db', 'modositva', 'szerzo'],
  'Interjúk': ['id', 'prezi_id', 'munkatars_id', 'datum', 'ido', 'allapot', 'jegyzet', 'rogzitve', 'szerzo'],
  'Áthúzások': ['munkatars_id', 'kulcs', 'ugyfel', 'ido', 'szerzo'],
  'Prezik': ['id', 'munkatars_id', 'datum', 'jelolt', 'telefon', 'forras', 'eredmeny', 'jegyzet', 'letrehozva', 'szerzo', 'modositva', 'jelolesek'],
  'Vezetőjelöltek': ['munkatars_id', 'nev', 'szint', 'csoportok', 'sorrend', 'letrehozva', 'modositva', 'szerzo'],
  'Vezetőjelölti alkalmak': ['id', 'datum', 'cim', 'resztvevok', 'tortent', 'kritika', 'anyagok', 'hatarido', 'megjegyzes', 'letrehozva', 'modositva', 'szerzo'],
  'Brigádok': ['id', 'nev', 'tagok', 'megjegyzes', 'aktiv', 'letrehozva', 'szerzo', 'modositva'],
  'Vizsgák': ['id', 'munkatars_id', 'brigad_id', 'datum', 'cim', 'pontok', 'osszegzes', 'rogzitve', 'szerzo', 'modositva'],
  'Célok': ['munkatars_id', 'honap', 'cel', 'vallalas', 'modositva', 'szerzo', 'korrekcio'],
  'Mérések': ['id', 'csapat', 'adat', 'modositva', 'szerzo'],
  'Vezetői tagok': ['email', 'nev', 'letrehozva'],
  'Beállítások': ['kulcs', 'ertek', 'modositva', 'szerzo'],
  'Vezetői listák': ['id', 'cim', 'sorrend', 'archiv', 'letrehozva'],
  'Vezetői kártyák': ['id', 'lista_id', 'cim', 'leiras', 'cimkek', 'hatarido', 'teendok', 'sorrend', 'archiv', 'letrehozva', 'modositva', 'szerzo', 'elozo'],
  'Vezetői megjegyzések': ['id', 'kartya_id', 'szoveg', 'ido', 'szerzo', 'nev'],
  'Bedolgozások': ['id', 'nev', 'mentor', 'mentor_email', 'csapat', 'adat', 'letrehozva', 'modositva', 'szerzo', 'aktiv'],
  'Bedolgozás elemzések': ['elem_id', 'bd_id', 'munkatars_id', 'ugyfel', 'kulcs', 'allapot', 'utolso', 'ido'],
  'Értesítések': ['id', 'tipus', 'munkatars_id', 'munkatars_nev', 'ugyfel', 'kulcs', 'cimzettek', 'letrehozva', 'szerzo', 'kesz', 'kesz_ido', 'kesz_szerzo']
};

/* ================= belépési pont ================= */

function doGet() {
  return json_({ ok: true, szolgaltatas: 'Felber Kontroll SZB' });
}

function doPost(e) {
  let k;
  try { k = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return json_({ hiba: 'Hibás kérés.' }); }
  try {
    return json_(kezel_(k));
  } catch (err) {
    if (err && err.felhasznaloi) return json_({ hiba: err.message, kod: err.kod || '' });
    return json_({ hiba: 'Szerverhiba: ' + String((err && err.message) || err) });
  }
}

function kezel_(k) {
  MEMO_ = {};
  if (k.muvelet === 'belepes') return belepes_(k.email, k.jelszo);
  if (k.muvelet === 'googleBelepes') return googleBelepes_(k.idToken);
  if (k.muvelet === 'googleAllapot') return { google: !!GOOGLE_CLIENT_ID };
  const en = munkamenet_(k.token);
  // Megtekintő (pl. a felsővezető): mindent lát, de semmit nem módosíthat
  if (en.szerep === 'megfigyelo' && MEGTEKINTO_MUVELETEK.indexOf(k.muvelet) < 0) hiba_('Csak megtekintési jogod van – szerkeszteni nem tudsz.');
  switch (k.muvelet) {
    case 'kilepes': PropertiesService.getScriptProperties().deleteProperty('m_' + k.token); return { ok: true };
    case 'adatok': return adatok_(en);
    case 'pipeline': pipelineJog_(en, k.munkatars_id); bdDuplikacioElott_(k.munkatars_id); return pipeline_(en, k.munkatars_id, !!k.friss);
    case 'ugyfelKereses': return ugyfelKereses_(en, k.q);
    case 'pipelineOsszesito': return pipelineOsszesito_(en, !!k.friss);
    case 'celokMent': return zarral_(function () { return celokMent_(en, k); });
    case 'korrekcioMent': return zarral_(function () { return korrekcioMent_(en, k); });
    case 'pipelineMent': return zarral_(function () { return pipelineMent_(en, k); });
    case 'pipelineUj': return zarral_(function () { return pipelineUj_(en, k); });
    case 'urlap': return urlap_();
    case 'alkalomUj': return zarral_(function () { return alkalomUj_(en, k); });
    case 'alkalomMod': return zarral_(function () { return alkalomMod_(en, k); });
    case 'alkalomTorol': return zarral_(function () { return alkalomTorol_(en, k); });
    case 'athuzas': return zarral_(function () { return athuzas_(en, k); });
    case 'preziMent': return zarral_(function () { return preziMent_(en, k); });
    case 'vizsgak': return vizsgak_(en);
    case 'brigadMent': return zarral_(function () { return brigadMent_(en, k); });
    case 'brigadTorol': return zarral_(function () { return brigadTorol_(en, k.id); });
    case 'vizsgaMent': return zarral_(function () { return vizsgaMent_(en, k); });
    case 'vizsgaTorol': return zarral_(function () { return vizsgaTorol_(en, k.id); });
    case 'vezetojeloltiOsszes': return en.szerep === 'admin' ? vjOsszes_() : { jog: false };
    case 'vezetojeloltiAllit': admin_(en); return zarral_(function () { return vjAllit_(en, k); });
    case 'vezetojeloltiUj': admin_(en); return zarral_(function () { return vjUj_(en, k.munkatars_id, k.szint); });
    case 'vezetojeloltiMod': admin_(en); return zarral_(function () { return vjMod_(en, k); });
    case 'vezetojeloltiAlkalom': admin_(en); return zarral_(function () { return vjAlkalom_(en, k); });
    case 'interjuMent': return zarral_(function () { return interjuMent_(en, k); });
    case 'interjuTorol': return zarral_(function () { return interjuTorol_(en, k.id); });
    case 'preziTorol': return zarral_(function () { return preziTorol_(en, k.id); });
    case 'elemzesTorol': return zarral_(function () { return elemzesTorol_(en, k); });
    case 'jegyzetMent': return zarral_(function () { return jegyzetMent_(en, k); });
    case 'jegyzetTorol': return zarral_(function () { return jegyzetTorol_(en, k.id); });
    case 'feladatMent': return zarral_(function () { return feladatMent_(en, k); });
    case 'feladatAllit': return zarral_(function () { return feladatAllit_(en, k.id, !!k.kesz); });
    case 'feladatTorol': return zarral_(function () { return feladatTorol_(en, k.id); });
    case 'meresek': return meresek_(en, !!k.friss);
    case 'vezetoi': return vezetoiAdat_(en);
    case 'beallitasok': return beallitasok_(en);
    case 'beallitasMent': return zarral_(function () { return beallitasMent_(en, k); });
    case 'vezetoiMent': return zarral_(function () { return vezetoiMent_(en, k); });
    case 'bedolgozasok': if (bedolgozoE_(en)) bedolgozasAutoImport_(); return bedolgozasok_(en);
    case 'bedolgozasMent': return zarral_(function () { return bedolgozasMent_(en, k); });
    case 'bedolgozasTorol': return zarral_(function () { return bedolgozasTorol_(en, k.id); });
    case 'meresMent': return zarral_(function () { return meresMent_(en, k); });
    case 'meresPipa': return zarral_(function () { return meresPipa_(en, k); });
    case 'eredmeny': return eredmeny_(k.lap);
    case 'telefonparty': return telefonparty_(en, k.party_id);
    case 'telefonpartyPipal': return zarral_(function () { return telefonpartyPipal_(en, k.party_id, k.kulcs, k.db); });
    case 'telefonpartyUj': return zarral_(function () { return telefonpartyUj_(en, k); });
    case 'telefonpartyTorol': return zarral_(function () { return telefonpartyTorol_(en, k.party_id); });
    case 'ertesitesKesz': return zarral_(function () { return ertesitesKesz_(en, k.id); });
    case 'jelszoCsere': return zarral_(function () { return jelszoCsere_(en, k.regi, k.uj); });
    case 'adatKulcsBeallit': admin_(en);
      if (!/^[0-9a-f]{128}$/.test(String(k.kulcs || ''))) hiba_('Hibás kulcs.');
      PropertiesService.getScriptProperties().setProperty('fbr_adatkulcs', k.kulcs); return { ok: true };
    case 'szinkron': admin_(en); return zarral_(csoportSzinkron_);
    case 'szinkronAllapot': admin_(en); return JSON.parse(PropertiesService.getScriptProperties().getProperty('szinkron_utolso') || '{}');
    case 'felhasznalok': admin_(en); return { felhasznalok: felhasznalokLista_() };
    case 'felhasznaloMent': admin_(en); return zarral_(function () { return felhasznaloMent_(k); });
    case 'felhasznaloTorol': admin_(en); return zarral_(function () { return felhasznaloTorol_(en, k.email); });
    case 'munkatarsMent': admin_(en); return zarral_(function () { return munkatarsMent_(k); });
    case 'munkatarsTorol': admin_(en); return zarral_(function () { return munkatarsTorol_(k.id); });
    case 'munkatarsTomeg': admin_(en); return zarral_(function () {
      const lista = Array.isArray(k.lista) ? k.lista.slice(0, 200) : [];
      lista.forEach(function (m, i) { munkatarsMent_({ nev: m.nev, csapat: m.csapat, pozicio: m.pozicio, sorrend: String(100 + i) }); });
      return { ok: true, db: lista.length };
    });
  }
  hiba_('Ismeretlen művelet.');
}

/* ================= belépés, munkamenet ================= */

function belepes_(email, jelszo) {
  email = String(email || '').trim().toLowerCase();
  if (!email || !jelszo) hiba_('Add meg az e-mail-címet és a jelszót.');
  const cache = CacheService.getScriptCache(), kulcs = 'proba_' + email;
  const probak = Number(cache.get(kulcs) || 0);
  if (probak >= 8) hiba_('Túl sok sikertelen próbálkozás. Próbáld újra 15 perc múlva.');

  zarral_(adminLetrehoz_);
  const f = sorok_('Felhasználók').filter(function (x) { return x.email.toLowerCase() === email && x.aktiv !== 'nem'; })[0];
  if (!f || !f.so || lenyomat_(jelszo, f.so) !== f.jelszo_hash) {
    cache.put(kulcs, String(probak + 1), 900);
    Utilities.sleep(600);
    hiba_('Hibás e-mail-cím vagy jelszó.');
  }
  cache.remove(kulcs);
  if (GOOGLE_CLIENT_ID && f.szerep !== 'admin') hiba_('Jelszóval már nem lehet belépni: lépj be a Google-fiókoddal.');
  return munkamenetNyit_(f, false);
}

/** Új munkamenet; a válaszban az eredményjelző adatkulcsa is benne van (egy belépés mindkettőhöz). */
function munkamenetNyit_(f, google) {
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const m = { email: String(f.email).trim().toLowerCase(), lejar: Date.now() + MUNKAMENET_NAP * 864e5 };
  if (google) m.g = 1;
  PropertiesService.getScriptProperties().setProperty('m_' + token, JSON.stringify(m));
  takarit_();
  return { token: token, en: enAdat_(f), adatKulcs: PropertiesService.getScriptProperties().getProperty('fbr_adatkulcs') || '', google: !!google };
}

/** Gmail-címeknél a pont és a „+valami” nem számít (szeker.szilvy@… = szekerszilvy@…). */
function emailNorm_(email) {
  const e = String(email || '').trim().toLowerCase(), i = e.lastIndexOf('@');
  if (i < 0) return e;
  const dom = e.slice(i + 1);
  if (dom !== 'gmail.com' && dom !== 'googlemail.com') return e;
  return e.slice(0, i).split('+')[0].replace(/\./g, '') + '@gmail.com';
}

/**
 * Belépés Google-fiókkal: a weboldal a Google-tól kapott azonosító tokent (ID token) küldi, ezt a Google
 * tokeninfo végpontja ellenőrzi (aláírás, lejárat). Csak a mi ügyfélazonosítónknak kiadott, megerősített
 * e-mail-című tokent fogadjuk el, és csak akkor, ha az e-mail-cím aktív felhasználó a Felhasználók lapon.
 */
function googleBelepes_(idToken) {
  if (!GOOGLE_CLIENT_ID) hiba_('A Google-belépés még nincs beállítva.');
  idToken = String(idToken || '');
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(idToken)) hiba_('Hibás Google-belépés, próbáld újra.');
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) hiba_('A Google-belépést nem sikerült ellenőrizni, próbáld újra.');
  const t = JSON.parse(r.getContentText() || '{}');
  const jo = t.aud === GOOGLE_CLIENT_ID &&
    (t.iss === 'accounts.google.com' || t.iss === 'https://accounts.google.com') &&
    String(t.email_verified) === 'true' && Number(t.exp) * 1000 > Date.now() && t.email;
  if (!jo) hiba_('A Google-belépést nem sikerült ellenőrizni, próbáld újra.');
  const email = emailNorm_(t.email);
  const f = sorok_('Felhasználók').filter(function (x) { return emailNorm_(x.email) === email && x.aktiv !== 'nem'; })[0];
  if (!f) hiba_('Ez a Google-fiók (' + String(t.email).toLowerCase() + ') nincs felvéve a csapat oldalára. Szólj Felber Dominiknak, vagy lépj be azzal a Gmail-címmel, amelyet a csapatnál megadtál.', 'nincs');
  return munkamenetNyit_(f, true);
}

/** Egyszer le kell futtatni (▶ Futtatás) a Google-belépés bekapcsolása után: engedélyt kér a külső kéréshez (tokeninfo). */
function googleEngedely() {
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=x', { muteHttpExceptions: true });
  Logger.log('Google-belépés: kapcsolat rendben (' + r.getResponseCode() + '). Ügyfélazonosító: ' + (GOOGLE_CLIENT_ID || 'NINCS MEGADVA'));
}

function munkamenet_(token) {
  const props = PropertiesService.getScriptProperties();
  const m = token && props.getProperty('m_' + token);
  if (!m) hiba_('Lépj be újra.', 'auth');
  const adat = JSON.parse(m);
  if (adat.lejar < Date.now()) { props.deleteProperty('m_' + token); hiba_('Lépj be újra.', 'auth'); }
  const f = sorok_('Felhasználók').filter(function (x) { return x.email.toLowerCase() === adat.email && x.aktiv !== 'nem'; })[0];
  if (!f) { props.deleteProperty('m_' + token); hiba_('Lépj be újra.', 'auth'); }
  // Google-belépés bekapcsolása után a régi, jelszóval nyitott munkamenetek (az adminét kivéve) érvényüket vesztik.
  if (GOOGLE_CLIENT_ID && !adat.g && f.szerep !== 'admin') { props.deleteProperty('m_' + token); hiba_('Lépj be a Google-fiókoddal.', 'auth'); }
  return f;
}

/** Lejárt munkamenetek törlése. */
function takarit_() {
  const props = PropertiesService.getScriptProperties(), most = Date.now(), minden = props.getProperties();
  Object.keys(minden).forEach(function (k) {
    if (k.indexOf('m_') !== 0) return;
    try { if (JSON.parse(minden[k]).lejar < most) props.deleteProperty(k); } catch (e) { props.deleteProperty(k); }
  });
}

/** Az első belépéskor létrehozza az admin felhasználót az ADMIN_* értékekből. */
function adminLetrehoz_() {
  if (!ADMIN_EMAIL || ADMIN_EMAIL.indexOf('IDE_') === 0 || !ADMIN_ELSO_JELSZO || ADMIN_ELSO_JELSZO.indexOf('IDE_') === 0) return;
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const van = sorok_('Felhasználók').some(function (x) { return x.email.toLowerCase() === email; });
  if (van) return;
  const so = ujSo_();
  hozzaad_('Felhasználók', { email: email, nev: ADMIN_NEV, szerep: 'admin', munkatars_id: '', csapat: '', jelszo_hash: lenyomat_(ADMIN_ELSO_JELSZO, so), so: so, aktiv: 'igen', letrehozva: most_() });
}

function lenyomat_(jelszo, so) {
  let h = so + '|' + jelszo;
  for (let i = 0; i < 1500; i++) {
    h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + '|' + jelszo, Utilities.Charset.UTF_8));
  }
  return h;
}
function ujSo_() { return Utilities.getUuid().replace(/-/g, ''); }

function ujJelszo_() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  let j = '';
  const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid());
  for (let i = 0; i < 10; i++) j += abc.charAt((b[i] + 256) % abc.length);
  return j.slice(0, 5) + '-' + j.slice(5);
}

/* ================= jogosultság ================= */

function enAdat_(f) { return { email: f.email, nev: f.nev, szerep: f.szerep, munkatars_id: f.munkatars_id, csapat: f.csapat }; }
function admin_(en) { if (en.szerep !== 'admin') hiba_('Ehhez nincs jogosultságod.'); }
/** Mindent láthat: az admin és a megtekintő („megfigyelo” szerep – csak olvasás). */
function latMindent_(en) { return en.szerep === 'admin' || en.szerep === 'megfigyelo'; }
const MEGTEKINTO_MUVELETEK = ['ugyfelKereses', 'beallitasok', 'vezetoi', 'kilepes', 'adatok', 'pipeline', 'pipelineOsszesito', 'urlap', 'eredmeny', 'telefonparty', 'meresek', 'bedolgozasok', 'szinkronAllapot', 'vizsgak'];

function lathatoMunkatarsak_(en) {
  const mt = sorok_('Munkatársak').filter(function (m) { return m.aktiv !== 'nem'; });
  if (latMindent_(en)) return mt;
  // A vezető a csapattagjait látja, a saját lapját nem (a róla írt SZB jegyzetek miatt). A saját Pipeline-ját külön kapja (sajatId_).
  // A „felettes” oszlopban megadott vezető (pl. Szekér Szilviánál Mayer Réka) a Kontroll SZB-jét is látja és írhatja – csak azt (csakSzb).
  if (en.szerep === 'vezeto') {
    const sajat = sajatId_(en, mt), nev = nevNorm_(en.nev);
    return mt.filter(function (m) { return m.id !== sajat && ((m.csapat && m.csapat === en.csapat) || (nev && m.felettes && nevNorm_(m.felettes) === nev)); })
      .map(function (m) { if (!(m.csapat && m.csapat === en.csapat)) m.csakSzb = '1'; return m; });
  }
  return mt.filter(function (m) { return m.id === en.munkatars_id; });
}
function lathatoIdk_(en) {
  const o = {};
  lathatoMunkatarsak_(en).forEach(function (m) { o[m.id] = true; });
  return o;
}
/** A felhasználó saját munkatárs-lapja: munkatársnál a hozzárendelt, vezetőnél a név szerint egyező lap. */
function sajatId_(en, mt) {
  if (en.munkatars_id) return en.munkatars_id;
  const n = nevNorm_(en.nev);
  const m = (mt || sorok_('Munkatársak').filter(function (x) { return x.aktiv !== 'nem'; })).filter(function (x) { return n && nevNorm_(x.nev) === n; })[0];
  return m ? m.id : '';
}
function kell_(en, mtId) { if (!lathatoIdk_(en)[mtId]) hiba_('Ehhez a munkatárshoz nincs hozzáférésed.'); }

/* ================= Vezetői tábla (Trello-szerű; csak a „Vezetői tagok” lapon felsoroltak) ================= */

function vezetoiJog_(en) {
  const e = String(en.email || '').toLowerCase();
  return sorok_('Vezetői tagok').some(function (t) { return emailNorm_(t.email) === emailNorm_(e); });
}
const VEZETOI_ALAP_LISTAK = ['Ötletek', 'Teendő', 'Folyamatban', 'Kész', 'Heti megbeszélések'];
function vezetoiAdat_(en) {
  if (!vezetoiJog_(en)) return { jog: false };
  let listak = sorok_('Vezetői listák').filter(function (l) { return l.archiv !== 'igen'; });
  if (!sorok_('Vezetői listák').length) {
    zarral_(function () {
      if (sorok_('Vezetői listák').length) return;
      VEZETOI_ALAP_LISTAK.forEach(function (c, i) { hozzaad_('Vezetői listák', { id: ujId_(), cim: c, sorrend: String(i + 1), archiv: 'nem', letrehozva: most_() }); });
    });
    listak = sorok_('Vezetői listák').filter(function (l) { return l.archiv !== 'igen'; });
  }
  const kartyak = sorok_('Vezetői kártyák').filter(function (c) { return c.archiv !== 'igen'; }).map(function (c) {
    let teendok = []; try { teendok = JSON.parse(c.teendok || '[]'); } catch (e) {}
    return { id: c.id, lista_id: c.lista_id, elozo: c.elozo || '', cim: c.cim, leiras: c.leiras, cimkek: c.cimkek ? String(c.cimkek).split(',').filter(String) : [], hatarido: c.hatarido, teendok: teendok, sorrend: Number(c.sorrend) || 0, letrehozva: c.letrehozva, modositva: c.modositva };
  });
  const ids = {}; kartyak.forEach(function (c) { ids[c.id] = 1; });
  const megjegyzesek = sorok_('Vezetői megjegyzések').filter(function (m) { return ids[m.kartya_id]; }).map(function (m) { return { id: m.id, kartya_id: m.kartya_id, szoveg: m.szoveg, ido: m.ido, nev: m.nev || m.szerzo }; });
  return { jog: true, listak: listak.map(function (l) { return { id: l.id, cim: l.cim, sorrend: Number(l.sorrend) || 0 }; }).sort(function (a, b) { return a.sorrend - b.sorrend; }), kartyak: kartyak, megjegyzesek: megjegyzesek };
}
function vezetoiMent_(en, k) {
  if (!vezetoiJog_(en)) hiba_('Ehhez nincs jogosultságod.');
  function sz(v, max) { return String(v == null ? '' : v).slice(0, max || 200); }
  function kartya(id) { const c = sorok_('Vezetői kártyák').filter(function (x) { return x.id === id && x.archiv !== 'igen'; })[0]; if (!c) hiba_('A kártya nem található – frissítsd az oldalt.'); return c; }
  function lista(id) { const l = sorok_('Vezetői listák').filter(function (x) { return x.id === id && x.archiv !== 'igen'; })[0]; if (!l) hiba_('A lista nem található – frissítsd az oldalt.'); return l; }
  const t = k.tipus;
  // a böngésző azonnal megmutatja az új elemet a saját azonosítójával; ugyanazzal mentjük (újrapróbálkozáskor nem duplázódik)
  const ujAz = /^[0-9a-f]{12}$/.test(String(k.uj_id || '')) ? String(k.uj_id) : ujId_();
  function van(lap) { return !!k.uj_id && sorok_(lap).some(function (x) { return x.id === ujAz; }); }
  // sorrend: egyszer olvasunk, és csak a ténylegesen változó sorokat írjuk
  function sorrendIr(lap, ids) { const l = sorok_(lap), m = {}; l.forEach(function (x) { m[x.id] = x; }); (ids || []).forEach(function (id, i) { const x = m[id]; if (x && String(x.sorrend) !== String(i + 1)) frissit_(lap, x._sor, { sorrend: String(i + 1) }); }); }
  if (t === 'listaUj') {
    if (van('Vezetői listák')) return vezetoiAdat_(en);
    const max = sorok_('Vezetői listák').reduce(function (m, l) { return Math.max(m, Number(l.sorrend) || 0); }, 0);
    hozzaad_('Vezetői listák', { id: ujAz, cim: sz(k.cim, 80) || 'Új lista', sorrend: String(max + 1), archiv: 'nem', letrehozva: most_() });
  } else if (t === 'listaMod') {
    frissit_('Vezetői listák', lista(k.id)._sor, { cim: sz(k.cim, 80) || 'Lista' });
  } else if (t === 'listaTorol') {
    const l = lista(k.id);
    frissit_('Vezetői listák', l._sor, { archiv: 'igen' });
    sorok_('Vezetői kártyák').filter(function (c) { return c.lista_id === l.id && c.archiv !== 'igen'; }).forEach(function (c) { frissit_('Vezetői kártyák', c._sor, { archiv: 'igen', modositva: most_() }); });
  } else if (t === 'listakSorrend') {
    sorrendIr('Vezetői listák', k.sorrend);
  } else if (t === 'kartyaUj') {
    if (van('Vezetői kártyák')) return vezetoiAdat_(en);
    lista(k.lista_id);
    const max = sorok_('Vezetői kártyák').filter(function (c) { return c.lista_id === k.lista_id; }).reduce(function (m, c) { return Math.max(m, Number(c.sorrend) || 0); }, 0);
    hozzaad_('Vezetői kártyák', { id: ujAz, lista_id: k.lista_id, cim: sz(k.cim, 200) || 'Új kártya', leiras: '', cimkek: '', hatarido: '', teendok: '[]', sorrend: String(max + 1), archiv: 'nem', letrehozva: most_(), modositva: most_(), szerzo: en.email });
  } else if (t === 'kartyaMod') {
    const c = kartya(k.id), v = { modositva: most_(), szerzo: en.email };
    if ('cim' in k) v.cim = sz(k.cim, 200) || 'Kártya';
    if ('leiras' in k) v.leiras = sz(k.leiras, 20000);
    if ('cimkek' in k) v.cimkek = (Array.isArray(k.cimkek) ? k.cimkek : []).map(function (x) { return sz(x, 20).replace(/,/g, ''); }).join(',');
    if ('hatarido' in k) v.hatarido = /^\d{4}-\d{2}-\d{2}$/.test(String(k.hatarido)) ? k.hatarido : '';
    if ('teendok' in k) v.teendok = JSON.stringify((Array.isArray(k.teendok) ? k.teendok : []).slice(0, 100).map(function (x) { return { t: sz(x.t, 300), k: !!x.k }; }));
    frissit_('Vezetői kártyák', c._sor, v);
  } else if (t === 'kartyaMozgat') {
    lista(k.lista_id);
    const c = kartya(k.id);
    const vm = { lista_id: k.lista_id, modositva: most_() };
    if ('elozo' in k) vm.elozo = /^[0-9a-f]{12}$/.test(String(k.elozo || '')) ? String(k.elozo) : '';   // archiváláskor: honnan jött (visszaállításhoz)
    frissit_('Vezetői kártyák', c._sor, vm);
    sorrendIr('Vezetői kártyák', k.sorrend);
  } else if (t === 'kartyaTorol') {
    frissit_('Vezetői kártyák', kartya(k.id)._sor, { archiv: 'igen', modositva: most_() });
  } else if (t === 'megjegyzesUj') {
    if (van('Vezetői megjegyzések')) return vezetoiAdat_(en);
    kartya(k.kartya_id);
    const szoveg = sz(k.szoveg, 5000).trim(); if (!szoveg) hiba_('Üres megjegyzés.');
    hozzaad_('Vezetői megjegyzések', { id: ujAz, kartya_id: k.kartya_id, szoveg: szoveg, ido: most_(), szerzo: en.email, nev: en.nev });
  } else if (t === 'megjegyzesTorol') {
    const m = sorok_('Vezetői megjegyzések').filter(function (x) { return x.id === k.id; })[0];
    if (m) torol_('Vezetői megjegyzések', m._sor);
  } else hiba_('Ismeretlen művelet.');
  return vezetoiAdat_(en);
}

/* ================= Bedolgozás (a „Bedolgozás - Felber BL” táblázat mintájára) ================= */

/** Bedolgozást az admin, a csapatvezetők és a vezetőjelöltek (VJ pozíció) láthatnak és vezethetnek. */
function bedolgozoE_(en) {
  if (latMindent_(en) || en.szerep === 'vezeto') return true;
  const m = en.munkatars_id && sorok_('Munkatársak').filter(function (x) { return x.id === en.munkatars_id; })[0];
  return !!(m && /^VJ$/i.test(String(m.pozicio || '').trim()));
}
/** Ki láthat egy bedolgozást: az admin mindet, mindenki más csak a sajátját (ahol ő a mentor). */
function bedolgozasLathat_(en, b) {
  if (latMindent_(en)) return true;
  return String(b.mentor_email).toLowerCase() === String(en.email).toLowerCase();
}
/** Választható mentorok (az admin felvételnél): aktív vezetők, vezetőjelöltek és adminok. */
function bedolgozasMentorok_() {
  const mt = {};
  sorok_('Munkatársak').forEach(function (m) { mt[m.id] = m; });
  return sorok_('Felhasználók').filter(function (f) { return f.aktiv !== 'nem'; }).filter(function (f) {
    if (f.szerep === 'admin' || f.szerep === 'vezeto') return true;
    const m = f.munkatars_id && mt[f.munkatars_id];
    return !!(m && /^VJ$/i.test(String(m.pozicio || '').trim()));
  }).map(function (f) { return { email: f.email, nev: f.nev, csapat: felhCsapat_(enAdat_(f)) }; });
}
function bedolgozasok_(en) {
  if (!bedolgozoE_(en)) return { jog: false, lista: [] };
  const lista = sorok_('Bedolgozások').filter(function (b) { return b.aktiv !== 'nem' && bedolgozasLathat_(en, b); }).map(function (b) {
    let adat = null; try { adat = JSON.parse(b.adat); } catch (e) {}
    return { id: b.id, nev: b.nev, mentor: b.mentor, mentor_email: b.mentor_email, csapat: b.csapat, adat: adat, letrehozva: b.letrehozva, modositva: b.modositva };
  });
  return { jog: true, admin: en.szerep === 'admin', mind: latMindent_(en), olvaso: en.szerep === 'megfigyelo', en: { email: en.email, nev: en.nev }, mentorok: en.szerep === 'admin' ? bedolgozasMentorok_() : [], lista: lista };
}
/** Új bedolgozás vagy meglévő mentése. k: { id?, nev, mentor_email? (csak admin), adat } – az adat a teljes állapot (JSON). */
function bedolgozasMent_(en, k) {
  if (!bedolgozoE_(en)) hiba_('Ehhez nincs jogosultságod.');
  const nev = String(k.nev || '').trim().slice(0, 80);
  if (!nev) hiba_('Add meg az új munkatárs nevét.');
  const adat = JSON.stringify(k.adat || {});
  if (adat.length > 45000) hiba_('Túl sok adat egy bedolgozásban (kérlek rövidíts a jegyzeteken).');
  if (k.id) {
    const b = sorok_('Bedolgozások').filter(function (x) { return x.id === k.id && x.aktiv !== 'nem'; })[0];
    if (!b) hiba_('A bedolgozás nem található. Frissítsd az oldalt.');
    if (!bedolgozasLathat_(en, b)) hiba_('Ehhez a bedolgozáshoz nincs hozzáférésed.');
    const v = { nev: nev, adat: adat, modositva: most_(), szerzo: en.email };
    if (en.szerep === 'admin' && k.mentor_email) {
      const mm = bedolgozasMentorok_().filter(function (x) { return x.email.toLowerCase() === String(k.mentor_email).toLowerCase(); })[0];
      if (mm) { v.mentor = mm.nev; v.mentor_email = mm.email; v.csapat = mm.csapat; }
    }
    frissit_('Bedolgozások', b._sor, v);
    let fig = '';
    try { fig = bdElemzesSzinkron_(b.id, nev, b.csapat, k.adat || {}); } catch (e) { fig = 'A közös elemzést nem sikerült átvinni az Ügyfeleim közé: ' + (e && e.message || e); Logger.log(fig); }
    const ki = bedolgozasok_(en);
    if (fig) ki.figyelem = fig;
    return ki;
  } else {
    let mentor = { nev: en.nev, email: en.email, csapat: felhCsapat_(en) };
    if (en.szerep === 'admin' && k.mentor_email) {
      const mm = bedolgozasMentorok_().filter(function (x) { return x.email.toLowerCase() === String(k.mentor_email).toLowerCase(); })[0];
      if (mm) mentor = mm;
    }
    hozzaad_('Bedolgozások', { id: ujId_(), nev: nev, mentor: mentor.nev, mentor_email: mentor.email, csapat: mentor.csapat, adat: adat, letrehozva: most_(), modositva: most_(), szerzo: en.email, aktiv: 'igen' });
  }
  return bedolgozasok_(en);
}
function bedolgozasTorol_(en, id) {
  const b = sorok_('Bedolgozások').filter(function (x) { return x.id === id && x.aktiv !== 'nem'; })[0];
  if (!b) hiba_('A bedolgozás nem található.');
  if (!(en.szerep === 'admin' || String(b.mentor_email).toLowerCase() === String(en.email).toLowerCase())) hiba_('Bedolgozást csak a mentor vagy az admin törölhet.');
  frissit_('Bedolgozások', b._sor, { aktiv: 'nem', modositva: most_(), szerzo: en.email });
  return bedolgozasok_(en);
}

/* ---------- Közös elemzés → a betanuló Ügyfeleim-je (Elemzés összegző „Összes” lap) ----------
 * A bedolgozásban rögzített (azonosítóval rendelkező, névvel kitöltött) közös elemzésből a betanulónál ügyfélsor lesz.
 * Az első ilyen elemzésnél a betanuló bekerül a Munkatársak közé (ha még nincs ott).
 * Ha a munkatárs maga is felviszi ugyanazt az ügyfelet, a vezető által létrehozott sor törlődik az „Összes” lapról
 * (a bedolgozásban az elemzés megmarad). Kapcsolótábla: „Bedolgozás elemzések” (allapot: aktiv | mt | levalasztva | eltunt).
 */
const BD_TEMA_CIMKE = { nyugdij: 'Nyugdíj', lakas: 'Lakás', gyermek: 'Gyermek', eu: 'EÜ', befektetes: 'Befektetés' };
function bdElemzesMezok_(e) {
  const t = e.temak || {};
  return {
    ugyfel: String(e.nev || '').trim().slice(0, 200),
    aj: String(e.ajanlasok == null ? '' : e.ajanlasok).trim(),
    ta: (e.check || [])[0] ? 'Igen' : 'Nem',
    temak: Object.keys(BD_TEMA_CIMKE).filter(function (x) { return t[x]; }).map(function (x) { return BD_TEMA_CIMKE[x]; }).join(', '),
    igeny: String(e.igenyek || '').trim().slice(0, 4000)
  };
}
/** A betanuló a Munkatársak között (név szerint; becenév esetén vezetéknév + a keresztnév eleje). Ha nincs, felveszi. */
function bdMunkatars_(nev, csapat) {
  const mt = sorok_('Munkatársak').filter(function (m) { return m.aktiv !== 'nem'; }), cel = nevSzavak_(nev);
  let m = mt.filter(function (x) { return nevNorm_(x.nev) === cel.join(' '); })[0];
  if (!m && cel.length >= 2) {
    const t = mt.filter(function (x) { const w = nevSzavak_(x.nev); return w.length >= 2 && w[0] === cel[0] && w[w.length - 1].slice(0, 3) === cel[cel.length - 1].slice(0, 3); });
    if (t.length === 1) m = t[0];
  }
  if (m) return m;
  const uj = { id: ujId_(), nev: String(nev).trim(), csapat: String(csapat || '').trim() || 'Felber csapat', pozicio: 'Gyak', sorrend: '500', aktiv: 'igen' };
  hozzaad_('Munkatársak', uj);
  return uj;
}
/** A munkatárs neve úgy, ahogy az „Összes” lapon (és a saját lapja QUERY-jében) szerepel. */
/**
 * A saját lap QUERY-jében szereplő munkatárs-nevek (ahogy az „Összes” B oszlopában állnak). Átvett ügyfeleknél több is lehet
 * (pl. ={QUERY(… B = 'Zsinka Ildikó'…); QUERY(… B = 'Molnár Andus'…)}): az utolsó a lap gazdájáé, az új sorok ehhez kerülnek.
 */
function lapNevek_(lap) {
  const f = String(lap.getRange(1, 1).getFormula() || ''), re = /B\s*=\s*'([^']+)'/g, ki = [];
  let t; while ((t = re.exec(f))) ki.push(t[1]);
  return ki;
}
/** Hány sor jelenik meg a saját lapon (az „Összes” sorai közül, amelyek munkatárs-neve a lap QUERY-jében szerepel). */
function lapSorokSzama_(osszes, oMunk, nevek) {
  const n = osszes.getLastRow(); if (n < 2) return 0;
  const k = {}; nevek.forEach(function (x) { k[String(x).trim()] = true; });
  return osszes.getRange(2, oMunk + 1, n - 1, 1).getValues().filter(function (r) { return k[String(r[0]).trim()]; }).length;
}
function bdOsszesNev_(L, m) {
  if (L.lap) { const t = lapNevek_(L.lap); if (t.length) return t[t.length - 1]; }
  return m.nev;
}
function bdOszlop_(L, re) { return L.oFej.findIndex(function (h) { return re.test(h); }) + 1; }
var BD_OSZLOPOK = [['ugyfel', /ügyfél neve/i], ['aj', /hány db\.? ajánlás/i], ['ta', /lett tanácsadás időpont/i], ['temak', /melyik témákat/i], ['igeny', /konkrét igény 1/i]];
/** Az „Összes” lapon a munkatárs (név szerint) sorai: [{ sor, kulcs, ugyfel }]. */
function bdOsszesSorai_(L, bNev) {
  const n = L.osszes.getLastRow(); if (n < 2) return [];
  const v = L.osszes.getRange(2, 1, n - 1, L.formN).getValues(), cel = nevNorm_(bNev), ki = [];
  v.forEach(function (r, i) { if (nevNorm_(r[L.oMunk]) === cel) ki.push({ sor: i + 2, kulcs: idoKulcs_(r[0]), ugyfel: String(r[L.oUgyfel] == null ? '' : r[L.oUgyfel]).trim() }); });
  return ki;
}
function bdElemzesSzinkron_(bdId, nev, csapat, adat) {
  const elemek = (Array.isArray(adat.elemzesek) ? adat.elemzesek : []).filter(function (e) { return e && e.id && String(e.nev || '').trim(); })
    .map(function (e) { return Object.assign({}, e, { id: String(e.id).slice(0, 40) }); });
  const kapcs = sorok_('Bedolgozás elemzések').filter(function (x) { return x.bd_id === bdId; });
  const vanElem = {}; elemek.forEach(function (e) { vanElem[e.id] = true; });
  // törölt (vagy névtelenné vált) elemzés: a sor megmarad az Ügyfeleim-ben, csak a kapcsolat szűnik meg
  kapcs.filter(function (x) { return x.allapot === 'aktiv' && !vanElem[x.elem_id]; }).forEach(function (x) { frissit_('Bedolgozás elemzések', x._sor, { allapot: 'levalasztva', ido: most_() }); });
  if (!elemek.length) return '';
  const m = bdMunkatars_(nev, csapat);
  const ss = SpreadsheetApp.openById(ELEMZES_TABLAZAT_ID);
  if (!ss.getSheetByName('Összes')) return '';
  const L = elrendezes_(ss, m), bNev = bdOsszesNev_(L, m);
  if (L.oUgyfel < 0 || L.oMunk < 0) hiba_('Az „Összes” lap fejléce nem a megszokott.');
  const kap = {}; sorok_('Bedolgozás elemzések').filter(function (x) { return x.bd_id === bdId; }).forEach(function (x) { kap[x.elem_id] = x; });
  let figyelem = '', valtozott = false;
  elemek.forEach(function (e) {
    const uj = bdElemzesMezok_(e), k = kap[e.id];
    if (!k) {
      const meglevo = bdOsszesSorai_(L, bNev).filter(function (r) { return nevNorm_(r.ugyfel) === nevNorm_(uj.ugyfel); })[0];
      if (meglevo) { hozzaad_('Bedolgozás elemzések', { elem_id: e.id, bd_id: bdId, munkatars_id: m.id, ugyfel: uj.ugyfel, kulcs: meglevo.kulcs, allapot: 'mt', utolso: '', ido: most_() }); return; }
      let celSajat = 0;
      if (L.lap) {
        const nv = lapNevek_(L.lap);
        celSajat = (nv.length > 1 ? lapSorokSzama_(L.osszes, L.oMunk, nv) : bdOsszesSorai_(L, bNev).length) + 2;
        const oszlopN = L.lap.getLastColumn();
        if (oszlopN > L.k && L.lap.getRange(celSajat, L.k + 1, 1, oszlopN - L.k).getValues()[0].some(function (c) { return c !== '' && c !== null && c !== false; })) {
          figyelem = 'A(z) „' + uj.ugyfel + '” elemzést nem tettem át az Ügyfeleim közé, mert a munkatárs lapján az új sor helyén már van kézi adat.'; return;
        }
      }
      const sor = L.osszes.getLastRow() + 1;
      L.osszes.getRange(sor, 1).setValue(new Date());
      L.osszes.getRange(sor, L.oMunk + 1).setValue(bNev);
      BD_OSZLOPOK.forEach(function (o) { const c = bdOszlop_(L, o[1]); if (c > 0 && uj[o[0]] !== '') irCella_(L.osszes, sor, c, { ertek: uj[o[0]] }, L.oFej[c - 1]); });
      SpreadsheetApp.flush();
      hozzaad_('Bedolgozás elemzések', { elem_id: e.id, bd_id: bdId, munkatars_id: m.id, ugyfel: uj.ugyfel, kulcs: idoKulcs_(L.osszes.getRange(sor, 1).getValue()), allapot: 'aktiv', utolso: JSON.stringify(uj), ido: most_() });
      valtozott = true;
      return;
    }
    if (k.allapot !== 'aktiv') return;
    let regi = {}; try { regi = JSON.parse(k.utolso || '{}'); } catch (x) {}
    const mezok = BD_OSZLOPOK.filter(function (o) { return String(regi[o[0]] == null ? '' : regi[o[0]]) !== uj[o[0]]; });
    if (!mezok.length) return;
    const sor = bdOsszesSorai_(L, bNev).filter(function (r) { return r.kulcs === k.kulcs && r.ugyfel === String(k.ugyfel).trim(); })[0];
    if (!sor) { frissit_('Bedolgozás elemzések', k._sor, { allapot: 'eltunt', ido: most_() }); return; }
    // csak a vezető által azóta módosított mezők íródnak át (a munkatárs saját javításai megmaradnak)
    mezok.forEach(function (o) { const c = bdOszlop_(L, o[1]); if (c > 0) irCella_(L.osszes, sor.sor, c, { ertek: uj[o[0]] }, L.oFej[c - 1]); });
    frissit_('Bedolgozás elemzések', k._sor, { ugyfel: uj.ugyfel, utolso: JSON.stringify(uj), ido: most_() });
    valtozott = true;
  });
  if (valtozott) SpreadsheetApp.flush();
  bdDuplikaciok_(m, ss);
  gyorsTarTorol_(m.id);
  return figyelem;
}
/**
 * Ha a munkatárs maga is felvitte ugyanazt az ügyfelet (azonos név, másik sor), a vezető által létrehozott sort törli
 * az „Összes” lapról (saját lapnál a kézi oszlopok celláit is feljebb csúsztatja). Zár alatt hívandó.
 */
function bdDuplikaciok_(m, ss) {
  const kapcs = sorok_('Bedolgozás elemzések').filter(function (x) { return x.munkatars_id === m.id && x.allapot === 'aktiv'; });
  if (!kapcs.length) return 0;
  ss = ss || SpreadsheetApp.openById(ELEMZES_TABLAZAT_ID);
  if (!ss.getSheetByName('Összes')) return 0;
  const L = elrendezes_(ss, m), bNev = bdOsszesNev_(L, m);
  let db = 0;
  kapcs.forEach(function (k) {
    const sorok = bdOsszesSorai_(L, bNev);
    const sajat = sorok.filter(function (r) { return r.kulcs === k.kulcs && r.ugyfel === String(k.ugyfel).trim(); });
    if (sajat.length !== 1) { if (!sajat.length) frissit_('Bedolgozás elemzések', k._sor, { allapot: 'eltunt', ido: most_() }); return; }
    const masik = sorok.filter(function (r) { return r.kulcs !== k.kulcs && nevNorm_(r.ugyfel) === nevNorm_(k.ugyfel); })[0];
    if (!masik) return;
    if (L.lap) {
      const sajatSor = forrasSor_(L, 0, k.kulcs, String(k.ugyfel).trim());
      if (!sajatSor) return;   // nem biztos, melyik sor: inkább nem törlünk
      const utolso = L.lap.getLastColumn();
      if (utolso > L.k) L.lap.getRange(sajatSor, L.k + 1, 1, utolso - L.k).deleteCells(SpreadsheetApp.Dimension.ROWS);
    }
    L.osszes.deleteRow(sajat[0].sor);
    const uto = ss.getSheetByName('Utókövetés');
    if (uto) utoSorok_(ss).filter(function (a) { return a.munkatars_id === m.id && a.kulcs === k.kulcs && String(a.ugyfel).trim() === String(k.ugyfel).trim(); })
      .map(function (a) { return a._sor; }).sort(function (a, b) { return b - a; }).forEach(function (s2) { uto.deleteRow(s2); });
    minEllErtesitesTorol_(m.id, k.kulcs);
    frissit_('Bedolgozás elemzések', k._sor, { allapot: 'mt', kulcs: masik.kulcs, ido: most_() });
    SpreadsheetApp.flush();
    db++;
  });
  if (db) gyorsTarTorol_(m.id);
  return db;
}
function bdDuplikacioCsendes_(m, ss) { try { bdDuplikaciok_(m, ss); } catch (e) { Logger.log('Duplikáció-ellenőrzés hiba: ' + (e && e.message || e)); } }
/** Minden munkatársra (óránként, az emlékeztetővel együtt fut). */
/** Az Ügyfeleim megnyitása előtt: ha a munkatársnál van vezető által átvitt elemzés, előbb a duplikációk törlődnek. */
function bdDuplikacioElott_(mtId) {
  try {
    if (!sorok_('Bedolgozás elemzések').some(function (x) { return x.munkatars_id === mtId && x.allapot === 'aktiv'; })) return;
    const m = sorok_('Munkatársak').filter(function (x) { return x.id === mtId; })[0];
    if (m) zarral_(function () { MEMO_ = {}; bdDuplikaciok_(m); });
  } catch (e) { Logger.log('Duplikáció-ellenőrzés hiba: ' + (e && e.message || e)); }
}
function bdDuplikaciokMind_() {
  const ids = {}; sorok_('Bedolgozás elemzések').forEach(function (x) { if (x.allapot === 'aktiv') ids[x.munkatars_id] = true; });
  const mt = sorok_('Munkatársak').filter(function (m) { return ids[m.id]; });
  if (!mt.length) return;
  const ss = SpreadsheetApp.openById(ELEMZES_TABLAZAT_ID);
  mt.forEach(function (m) { try { bdDuplikaciok_(m, ss); } catch (e) { Logger.log('Duplikáció-ellenőrzés hiba (' + m.nev + '): ' + (e && e.message || e)); } });
}

/**
 * Kézi próba (▶ Futtatás a szerkesztőben: bedolgozasProba): élesben végigpróbálja a közös elemzés → Ügyfeleim folyamatot
 * egy kitalált betanulóval és ügyféllel, majd mindent visszatöröl. Az eredményt a Végrehajtási naplóba írja.
 */
function bedolgozasProba() {
  const NEV = 'Próbabetanuló Teszt', UGYFEL = 'Próba Ügyfél Teszt', ki = [];
  function ell(f, m) { ki.push((f ? '✅ ' : '❌ ') + m); }
  const admin = sorok_('Felhasználók').filter(function (f) { return f.szerep === 'admin' && f.aktiv !== 'nem'; })[0];
  if (!admin) throw new Error('Nincs admin felhasználó.');
  const en = enAdat_(admin);
  let bdId = '';
  zarral_(function () {
    try {
      let l = bedolgozasMent_(en, { nev: NEV, adat: { szb: [], elemzesek: [], ertekeles: {} } });
      bdId = (l.lista.filter(function (x) { return x.nev === NEV; })[0] || {}).id;
      ell(!!bdId, 'próba-bedolgozás létrejött');
      const adat = { szb: [], elemzesek: [{ id: 'proba1', nev: UGYFEL, ajanlasok: '2', igenyek: 'próba igény', temak: { lakas: true }, check: [true] }], ertekeles: {} };
      l = bedolgozasMent_(en, { id: bdId, nev: NEV, adat: adat });
      if (l.figyelem) ki.push('⚠️ ' + l.figyelem);
      MEMO_ = {};
      const m = sorok_('Munkatársak').filter(function (x) { return x.nev === NEV && x.aktiv !== 'nem'; })[0];
      ell(!!m, 'a betanuló bekerült a Munkatársak közé');
      if (!m) return;
      const pl = pipelineAdat_(m), ui = pl.fejlec.findIndex(function (h) { return /ügyfél neve/i.test(h); });
      const sajat = pl.sorok.filter(function (r) { return r[ui] === UGYFEL; });
      ell(sajat.length === 1, 'az ügyfél megjelent az Ügyfeleim-ben (' + sajat.length + ' sor)');
      // a munkatárs is felviszi ugyanazt → a vezetőé törlődjön
      const ss = SpreadsheetApp.openById(ELEMZES_TABLAZAT_ID), L = elrendezes_(ss, m), sor = L.osszes.getLastRow() + 1;
      L.osszes.getRange(sor, 1).setValue(new Date(Date.now() + 1000));
      L.osszes.getRange(sor, L.oMunk + 1).setValue(NEV);
      L.osszes.getRange(sor, L.oUgyfel + 1).setValue(UGYFEL);
      SpreadsheetApp.flush();
      const torolt = bdDuplikaciok_(m, ss);
      const utana = pipelineAdat_(m).sorok.filter(function (r) { return r[ui] === UGYFEL; }).length;
      ell(torolt === 1 && utana === 1, 'duplikáció: a vezető sora törlődött, a munkatársé maradt (' + utana + ' sor)');
      const bd = bedolgozasok_(en).lista.filter(function (x) { return x.id === bdId; })[0];
      ell(bd && bd.adat.elemzesek.length === 1, 'a bedolgozásban az elemzés megmaradt');
    } catch (e) {
      ki.push('❌ Hiba: ' + (e && e.message || e));
    } finally {
      // takarítás: minden próbaadat törlése
      try {
        const ss = SpreadsheetApp.openById(ELEMZES_TABLAZAT_ID), o = ss.getSheetByName('Összes');
        if (o && o.getLastRow() >= 2) {
          const mi = o.getRange(1, 1, 1, o.getLastColumn()).getDisplayValues()[0].findIndex(function (h) { return /^munkatárs/i.test(String(h).trim()); });
          const v = o.getRange(2, mi + 1, o.getLastRow() - 1, 1).getValues();
          for (let i = v.length - 1; i >= 0; i--) if (String(v[i][0]).trim() === NEV) o.deleteRow(i + 2);
        }
        MEMO_ = {};
        sorok_('Bedolgozás elemzések').filter(function (x) { return x.bd_id === bdId || x.elem_id === 'proba1'; }).map(function (x) { return x._sor; }).sort(function (a, b) { return b - a; }).forEach(function (s2) { torol_('Bedolgozás elemzések', s2); });
        const mts = sorok_('Munkatársak').filter(function (x) { return x.nev === NEV; });
        mts.map(function (x) { return x._sor; }).sort(function (a, b) { return b - a; }).forEach(function (s2) { torol_('Munkatársak', s2); });
        sorok_('Bedolgozások').filter(function (x) { return x.nev === NEV; }).map(function (x) { return x._sor; }).sort(function (a, b) { return b - a; }).forEach(function (s2) { torol_('Bedolgozások', s2); });
        mts.forEach(function (x) { gyorsTarTorol_(x.id); });
        SpreadsheetApp.flush();
        ki.push('🧹 A próbaadatok törölve.');
      } catch (e) { ki.push('⚠️ Takarítási hiba: ' + (e && e.message || e) + ' – szólj, és kitörlöm kézzel.'); }
    }
  });
  const sz = ki.join('\n');
  Logger.log(sz);
  return sz;
}

/* ---------- Egyszeri import a „Bedolgozás - Felber BL” táblázatból (▶ Futtatás a szerkesztőben: bedolgozasImport) ---------- */
const BEDOLGOZAS_TABLAZAT_ID = '18X-zFawUmET1k4TPJapESNh_orz549B-d93BbcZXyzA';
/* A lapnév végén álló becenév → mentor (a Felhasználók lapon szereplő név). */
const BEDOLGOZAS_MENTOR = { 'ildi': 'Zsinka Ildikó', 'andus': 'Molnár Andrea', 'mila': 'Nagy Mila', 'szilvi': 'Szekér Szilvia', 'viki': 'Ádám- Grózly Viktória', 'dávid': 'Majoros Dávid', 'david': 'Majoros Dávid', 'réka': 'Mayer Réka', 'reka': 'Mayer Réka', 'anna': 'Szekér Anna', 'dominik': 'Felber BL' };
const BEDOLGOZAS_SZB_CIMEK = ['1. SZB', 'Bemutató igényfelmérés', '2. SZB', '3. SZB', '4. SZB', '5. SZB', '6. SZB', 'Vizsga checklist', 'Vizsga utáni SZB', '1. kontroll SZB', 'Belső elemző vizsga', 'Extrák'];

/** Egy bedolgozás-lap (értékek 2D tömbje) → a weboldal adatszerkezete. */
function bedolgozasLapFeldolgoz_(v) {
  function c(r, k) { const x = (v[r] || [])[k]; return x === null || x === undefined ? '' : String(x).trim(); }
  function b(r, k) { return /^true$/i.test(c(r, k)); }
  function bool(r, k) { return /^(true|false)$/i.test(c(r, k)); }
  const szb = BEDOLGOZAS_SZB_CIMEK.map(function (cim, i) {
    const k = i * 2, t = [];
    for (let r = 1; r <= 7; r++) { const n = c(r, k); if (n && !/^jegyzet/i.test(n) && !/provb\s*regisztr/i.test(n) && bool(r, k + 1)) t.push({ n: n, k: b(r, k + 1) }); }
    const tr = i < 7;
    return { cim: cim, t: t, jegyzet: tr ? c(8, k) : '', trening: tr ? c(10, k) : '', tr: tr };
  });
  const elemzesek = [];
  for (let r = 0; r < v.length; r++) {
    if (!/^\d+\.$/.test(c(r, 0)) || !/^név/i.test(c(r, 2))) continue;
    let veg = r + 1; while (veg < v.length && !(/^\d+\.$/.test(c(veg, 0)) && /^név/i.test(c(veg, 2)))) veg++;
    function keres(re, tol) { for (let x = tol; x < veg; x++) if (re.test(c(x, 0))) return x; return -1; }
    let aj = -1; for (let x = r + 1; x < veg; x++) if (/^ajánlások száma/i.test(c(x, 2))) { aj = x; break; }
    const alap = keres(/^alap témák/i, r), j1 = keres(/^javítandó/i, alap > -1 ? alap : r), kif = keres(/^kifejtett témák/i, r);
    const j2 = keres(/^javítandó/i, kif > -1 ? kif : r), chk = keres(/^neked checklist/i, r);
    let chk2 = -1; for (let x = chk > -1 ? chk + 1 : r; x < veg; x++) if (/^elkérte/i.test(c(x, 2))) { chk2 = x; break; }
    const e = {
      nev: c(r, 4), ajanlasok: aj > -1 ? c(aj, 4) : '', igenyek: c(r, 7),
      alapJ: j1 > -1 ? { cegbemutato: c(j1, 2), kepek: c(j1, 5), zaras: c(j1, 8), ajanlaskeres: c(j1, 11) } : {},
      temak: kif > -1 ? { nyugdij: b(kif, 3), lakas: b(kif, 5), gyermek: b(kif, 7), eu: b(kif, 9), befektetes: b(kif, 11) } : {},
      temaJ: j2 > -1 ? { nyugdij: c(j2, 2), lakas: c(j2, 4), gyermek: c(j2, 6), eu: c(j2, 8), befektetes: c(j2, 10) } : {},
      check: [chk, chk2].map(function (x) { return x > -1 ? [3, 5, 7, 9, 11].map(function (k) { return b(x, k); }) : [false, false, false, false, false]; }).reduce(function (a, x) { return a.concat(x); }, [])
    };
    const vanBenne = e.nev || e.ajanlasok || e.igenyek || e.check.some(Boolean) || Object.keys(e.temak).some(function (k) { return e.temak[k]; }) ||
      Object.keys(e.alapJ).concat(Object.keys(e.temaJ)).some(function (k) { return (e.alapJ[k] || e.temaJ[k]); });
    if (vanBenne) elemzesek.push(e);
    r = veg - 1;
  }
  const ert = { ajanlasok: '', elemzesek: '', pont: {}, plusz: {}, minusz: {} };
  const PT = { 'cégbemutató': 'cegbemutato', 'képek': 'kepek', 'nagytéma': 'nagytema', 'zárás': 'zaras', 'telefonálás': 'telefonalas' };
  for (let r = 0; r < Math.min(v.length, 40); r++) {
    if (/^ajánlások:/i.test(c(r, 12))) { ert.ajanlasok = c(r, 13); ert.elemzesek = c(r, 15); }
    const kul = PT[c(r, 12).toLowerCase()];
    if (kul && ert.pont[kul] === undefined) { ert.pont[kul] = c(r, 13); ert.plusz[kul] = c(r, 14); ert.minusz[kul] = c(r, 17); }
  }
  return { szb: szb, elemzesek: elemzesek, ertekeles: ert };
}

/** Az első megnyitáskor egyszer magától betölti a táblázat eddigi bedolgozásait (utána a weboldalon tölthetők). */
function bedolgozasAutoImport_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('bd_import_v1')) return;
  try {
    zarral_(function () {
      if (props.getProperty('bd_import_v1')) return;
      const j = bedolgozasImport();
      props.setProperty('bd_import_v1', JSON.stringify({ ido: most_(), felvett: j.felvett.length }));
    });
  } catch (e) { Logger.log('Bedolgozás import hiba: ' + (e && e.message || e)); }
}

/** Kézi futtatásra: a táblázat látható (nem rejtett) lapjait felveszi a Bedolgozások közé. A már meglévő (azonos nevű) bedolgozást kihagyja. */
function bedolgozasImport() {
  const ss = SpreadsheetApp.openById(BEDOLGOZAS_TABLAZAT_ID);
  const felh = sorok_('Felhasználók').filter(function (f) { return f.aktiv !== 'nem'; });
  const meglevo = {}; sorok_('Bedolgozások').forEach(function (b) { if (b.aktiv !== 'nem') meglevo[nevNorm_(b.nev)] = 1; });
  const jel = { felvett: [], kihagyott: [] };
  ss.getSheets().forEach(function (lap) {
    const lapnev = lap.getName().trim();
    if (lap.isSheetHidden() || /^standard$/i.test(lapnev)) return;
    const m = /^(.+?)\s*-\s*(.+)$/.exec(lapnev), nev = (m ? m[1] : lapnev).trim(), becenev = (m ? m[2] : '').trim().toLowerCase();
    if (meglevo[nevNorm_(nev)]) { jel.kihagyott.push(lapnev + ' (már megvan)'); return; }
    const mentorNev = BEDOLGOZAS_MENTOR[becenev] || '';
    const f = mentorNev && felh.filter(function (x) { return nevNorm_(x.nev) === nevNorm_(mentorNev); })[0];
    const adat = bedolgozasLapFeldolgoz_(lap.getRange(1, 1, Math.min(lap.getLastRow(), 400) || 1, Math.min(lap.getLastColumn(), 24) || 1).getDisplayValues());
    hozzaad_('Bedolgozások', { id: ujId_(), nev: nev, mentor: f ? f.nev : mentorNev, mentor_email: f ? f.email : '', csapat: f ? felhCsapat_(enAdat_(f)) : '', adat: JSON.stringify(adat),
      letrehozva: most_(), modositva: most_(), szerzo: 'import: ' + lapnev, aktiv: 'igen' });
    meglevo[nevNorm_(nev)] = 1;
    jel.felvett.push(nev + ' → mentor: ' + (f ? f.nev : (mentorNev || '?')) + ', ' + adat.elemzesek.length + ' elemzés, ' + adat.szb.reduce(function (n, x) { return n + x.t.filter(function (t) { return t.k; }).length; }, 0) + ' pipa');
  });
  Logger.log(JSON.stringify(jel, null, 1));
  return jel;
}

/* ================= Fiókvezetői mérés ================= */

/* Az első mérés a „Mérés” táblázat „Andus GST” lapja alapján (Molnár Andrea fiókvezetői mérése). */
const MERES_ALAP = {
  cim: 'Molnár Andrea – Fiókvezetői mérés',
  negyedevek: [
    { cimke: 'Mérés', nev: '2026 Q4', vallalas: 3500, cel: 5000, lepcsok: [500, 1500, 3500], honapok: ['Október', 'November', 'December'] },
    { cimke: 'Védés', nev: '2027 Q1', vallalas: 3500, cel: 5000, lepcsok: [500, 1500, 3500], honapok: ['Január', 'Február', 'Március'] }
  ],
  merfok: [0.1, 0.2, 0.35, 0.5, 0.65, 0.85, 1],
  sorok: [
    { nev: 'Molnár Andrea', poz: 'VR4', cel: 950, havi: 316, es: [null, null, null, null, null, null], aktiv: [false, false], celOk: [false, false] },
    { nev: 'Bódis Dorina', poz: 'R2', cel: 900, havi: 300, es: [480, null, null, null, null, null], aktiv: [false, false], celOk: [false, false] },
    { nev: 'Palásti Norbert', poz: 'R2', cel: 450, havi: 150, es: [null, null, null, null, null, null], aktiv: [false, false], celOk: [false, false] },
    { nev: 'Zsinka Ildikó', poz: 'R2', cel: 900, havi: 300, es: [468, null, null, null, null, null], aktiv: [true, false], celOk: [false, false] },
    { nev: 'Betanuló', poz: '', cel: 900, havi: 300, es: [null, null, null, null, null, null], aktiv: [false, false], celOk: [false, false] },
    { nev: 'Betanuló', poz: '', cel: 900, havi: 300, es: [null, null, null, null, null, null], aktiv: [false, false], celOk: [false, false] }
  ]
};
const MERES_ALAP_CSAPAT = 'Molnár csapat';

/** A felhasználó csapata (vezetőnél a Felhasználók lapról, munkatársnál a munkatárs-lapjáról). */
function felhCsapat_(en) {
  if (en.csapat) return String(en.csapat).trim();
  const m = en.munkatars_id && sorok_('Munkatársak').filter(function (x) { return x.id === en.munkatars_id; })[0];
  return m ? String(m.csapat || '').trim() : '';
}
function meresLathat_(en, cs) { return latMindent_(en) || (!!cs && felhCsapat_(en) === cs); }
function meresSzerk_(en, cs) { return en.szerep === 'admin' || (en.szerep === 'vezeto' && !!cs && felhCsapat_(en) === cs); }

/** A felhasználó által látható mérések (admin: mind; más: a saját csapatáé). Első híváskor létrehozza az alap mérést. */
function meresek_(en, friss) {
  let l = sorok_('Mérések');
  if (!l.length) {
    zarral_(function () { if (!sorok_('Mérések').length) hozzaad_('Mérések', { id: ujId_(), csapat: MERES_ALAP_CSAPAT, adat: JSON.stringify(MERES_ALAP), modositva: most_(), szerzo: 'rendszer' }); });
    l = sorok_('Mérések');
  }
  const lathato = l.filter(function (m) { return meresLathat_(en, m.csapat); });
  let osz = null;
  if (lathato.length) { try { osz = gyorsTar_('osz_v1', osszesitoAdat_, !!friss).lista; } catch (e) { osz = null; } }
  return {
    meresek: lathato.map(function (m) {
      let adat = null; try { adat = JSON.parse(m.adat); } catch (e) {}
      return { id: m.id, csapat: m.csapat, adat: adat, modositva: m.modositva, szerzo: m.szerzo, szerk: meresSzerk_(en, m.csapat), leadott: adat && osz ? meresLeadott_(adat, osz) : null };
    }).filter(function (m) { return m.adat; })
  };
}

/* Termelési hónap: az első kedd utáni naptól a következő hónap első keddjéig (az még ide tartozik). */
function elsoKedd_(y, m) { const x = new Date(y, m, 1); x.setDate(1 + ((2 - x.getDay() + 7) % 7)); return x; }
function termHoKulcs_(ymd) {
  const d = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || '')); if (!d) return '';
  let y = +d[1], m = +d[2] - 1; const dt = new Date(y, m, +d[3]), kezd = elsoKedd_(y, m); kezd.setDate(kezd.getDate() + 1);
  if (dt < kezd) { m--; if (m < 0) { m = 11; y--; } }
  return y + '-' + ('0' + (m + 1)).slice(-2);
}
/**
 * A mérés soraihoz (név szerint) az Ügyfeleim-ben leadott ES termelési havonta, soronként: [{ 'ÉÉÉÉ-HH': es } | null].
 * Mint a Havi teljesítményeknél: a tanácsadással rögzített ES a tanácsadás dátumán, a régi kézi ES az elemzés dátumán.
 */
function meresLeadott_(adat, osz) {
  return (adat.sorok || []).map(function (r) {
    const n = nevNorm_(r.nev), m = n && osz.filter(function (x) { return nevNorm_(x.nev) === n; })[0];
    if (!m) return null;
    const h = {};
    m.sorok.forEach(function (x) { if (x[6]) { const k = termHoKulcs_(x[0]); if (k) h[k] = (h[k] || 0) + x[6]; } });
    m.leadasok.forEach(function (x) { const k = termHoKulcs_(x[0]); if (k) h[k] = (h[k] || 0) + x[1]; });
    // havi korrekció (admin): a hónap valós leadott ES-e felülírja a számoltat
    sorok_('Célok').forEach(function (c) { if (c.munkatars_id === m.id && c.korrekcio !== '' && c.korrekcio != null) h[c.honap] = Number(c.korrekcio) || 0; });
    return h;
  });
}

function meresSzam_(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(/\s/g, '').replace(',', '.'));
  if (!isFinite(n) || n < 0 || n > 1e7) hiba_('Hibás szám: ' + v);
  return Math.round(n);
}
function meresSzoveg_(v, max) { return String(v === null || v === undefined ? '' : v).trim().slice(0, max || 80); }

/** Mérés mentése (admin, vagy a csapat vezetője). Az adatot ellenőrzi és normalizálja. */
function meresMent_(en, k) {
  const m = sorok_('Mérések').filter(function (x) { return x.id === k.id; })[0];
  if (!m) hiba_('A mérés nem található. Frissítsd az oldalt.');
  if (!meresSzerk_(en, m.csapat)) hiba_('Ehhez nincs jogosultságod.');
  const a = k.adat || {};
  const nq = Array.isArray(a.negyedevek) ? a.negyedevek.slice(0, 4) : [];
  if (!nq.length) hiba_('Legalább egy negyedév kell.');
  const negyedevek = nq.map(function (q) {
    const h = Array.isArray(q.honapok) ? q.honapok.slice(0, 3) : [];
    while (h.length < 3) h.push('');
    const lp = Array.isArray(q.lepcsok) ? q.lepcsok.slice(0, 3) : [];
    while (lp.length < 3) lp.push(null);
    return { cimke: meresSzoveg_(q.cimke, 30), nev: meresSzoveg_(q.nev, 30), vallalas: meresSzam_(q.vallalas), cel: meresSzam_(q.cel), lepcsok: lp.map(meresSzam_), honapok: h.map(function (x) { return meresSzoveg_(x, 20); }) };
  });
  const hossz = negyedevek.length * 3;
  const sorok = (Array.isArray(a.sorok) ? a.sorok.slice(0, 40) : []).map(function (r) {
    const es = Array.isArray(r.es) ? r.es.slice(0, hossz) : [];
    while (es.length < hossz) es.push(null);
    function bool(t) { t = Array.isArray(t) ? t : []; return negyedevek.map(function (_, i) { return !!t[i]; }); }
    return { nev: meresSzoveg_(r.nev, 60), poz: meresSzoveg_(r.poz, 12), cel: meresSzam_(r.cel), havi: meresSzam_(r.havi), es: es.map(meresSzam_), aktiv: bool(r.aktiv), celOk: bool(r.celOk) };
  });
  const merfok = (Array.isArray(a.merfok) ? a.merfok : MERES_ALAP.merfok).map(Number).filter(function (x) { return isFinite(x) && x > 0 && x <= 2; }).slice(0, 10);
  const adat = { cim: meresSzoveg_(a.cim, 80) || 'Fiókvezetői mérés', negyedevek: negyedevek, merfok: merfok, sorok: sorok };
  frissit_('Mérések', m._sor, { adat: JSON.stringify(adat), modositva: most_(), szerzo: en.email });
  return meresek_(en);
}

/**
 * Az eredményjelző saját beállításai (a CÉLOK táblázat helyett): csapatbeosztás, csapatfa, év végi rekord célok, jutalmak.
 * Mindenki olvashatja, csak admin írhatja. Egy JSON a „Beállítások” lapon, kulcs: eredmenyjelzo.
 */
function beallitasok_(en) {
  const s = sorok_('Beállítások').filter(function (x) { return x.kulcs === 'eredmenyjelzo'; })[0];
  let adat = null; if (s) { try { adat = JSON.parse(s.ertek); } catch (e) {} }
  return { adat: adat, modositva: s ? s.modositva : '', admin: en.szerep === 'admin' };
}
function beallitasMent_(en, k) {
  admin_(en);
  const a = k.adat;
  if (!a || typeof a !== 'object' || !Array.isArray(a.csapatok)) hiba_('Hibás beállítás.');
  const json = JSON.stringify(a);
  if (json.length > 45000) hiba_('Túl nagy a beállítás.');
  if (/^[=+\-@]/.test(json)) hiba_('Hibás beállítás.');
  const s = sorok_('Beállítások').filter(function (x) { return x.kulcs === 'eredmenyjelzo'; })[0];
  if (s) frissit_('Beállítások', s._sor, { ertek: json, modositva: most_(), szerzo: en.email });
  else hozzaad_('Beállítások', { kulcs: 'eredmenyjelzo', ertek: json, modositva: most_(), szerzo: en.email });
  return beallitasok_(en);
}

/** Egyetlen pipa (Aktív státusz / Cél) beállítása a mérésben: csak azt a mezőt írja, így két egyidejű pipálás nem írja felül egymást. */
function meresPipa_(en, k) {
  const m = sorok_('Mérések').filter(function (x) { return x.id === k.id; })[0];
  if (!m) hiba_('A mérés nem található. Frissítsd az oldalt.');
  if (!meresSzerk_(en, m.csapat)) hiba_('Ehhez nincs jogosultságod.');
  if (k.mezo !== 'aktiv' && k.mezo !== 'celOk') hiba_('Hibás mező.');
  let adat = null; try { adat = JSON.parse(m.adat); } catch (e) {}
  if (!adat || !Array.isArray(adat.sorok)) hiba_('A mérés adatai hibásak.');
  const i = Math.floor(Number(k.sor)), q = Math.floor(Number(k.q)), r = adat.sorok[i];
  if (!r || !(q >= 0 && q < (adat.negyedevek || []).length)) hiba_('A sor nem található. Frissítsd az oldalt.');
  if (k.nev != null && String(r.nev || '') !== String(k.nev)) hiba_('A táblázatot közben módosították. Frissítsd az oldalt.');
  r[k.mezo] = Array.isArray(r[k.mezo]) ? r[k.mezo] : [];
  while (r[k.mezo].length < adat.negyedevek.length) r[k.mezo].push(false);
  r[k.mezo][q] = !!k.ertek;
  frissit_('Mérések', m._sor, { adat: JSON.stringify(adat), modositva: most_(), szerzo: en.email });
  return meresek_(en);
}

/* ================= pipeline ================= */

/**
 * Egy munkatárs elemzései az „Elemzés összegző” táblázatból: a saját nevű lapja minden oszlopával
 * (űrlap-adatok + pipeline-oszlopok). Ha nincs saját lapja, az „Összes” lap rá vonatkozó sorai.
 * Csak az kapja meg, aki a munkatársat láthatja. Soronként visszaadja a sor számát és azonosítóját
 * (időbélyeg), hogy a szerkesztés pontosan oda írhasson vissza.
 */
function pipeline_(en, mtId, friss) {
  pipelineJog_(en, mtId);
  const m = sorok_('Munkatársak').filter(function (x) { return x.id === mtId; })[0];
  if (!m) hiba_('A munkatárs nem található.');
  const adat = gyorsTar_('pipe_v1_' + mtId, function () { return pipelineAdat_(m); }, friss);
  adat.athuzott = athuzottak_(mtId);
  return adat;
}
/** Az összesítő táblázatban áthúzott ügyfelek (kulcs|ügyfél) – nem számítanak a kilátás összegébe. */
function athuzottak_(mtId) {
  return sorok_('Áthúzások').filter(function (x) { return x.munkatars_id === mtId; }).map(function (x) { return x.kulcs + '|' + String(x.ugyfel).trim(); });
}
/** k: { munkatars_id, kulcs, ugyfel, be: true|false } */
function athuzas_(en, k) {
  pipelineJog_(en, k.munkatars_id);
  const kulcs = String(k.kulcs || ''), ugyfel = String(k.ugyfel || '').trim();
  if (!kulcs) hiba_('Hiányzik az ügyfél azonosítója.');
  const meglevo = sorok_('Áthúzások').filter(function (x) { return x.munkatars_id === k.munkatars_id && x.kulcs === kulcs && String(x.ugyfel).trim() === ugyfel; });
  if (k.be && !meglevo.length) hozzaad_('Áthúzások', { munkatars_id: k.munkatars_id, kulcs: kulcs, ugyfel: ugyfel, ido: most_(), szerzo: en.email });
  if (!k.be) meglevo.map(function (x) { return x._sor; }).sort(function (a, b) { return b - a; }).forEach(function (s2) { torol_('Áthúzások', s2); });
  return { ok: true, athuzott: athuzottak_(k.munkatars_id) };
}
/**
 * Ügyfélkereső: név (ékezet nélkül is) vagy telefonszám-részlet alapján keres azoknak a munkatársaknak az ügyfelei között,
 * akiknek az Ügyfeleim-jét a belépett felhasználó amúgy is látja (admin/megfigyelő: mindenki, vezető: a csapata + saját, munkatárs: saját).
 */
function ugyfelKereses_(en, q) {
  function egyszeru(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
  const kq = egyszeru(q), szamok = String(q || '').replace(/\D/g, '');
  if (kq.length < 2) return { talalatok: [], q: String(q || '') };
  const mt = sorok_('Munkatársak').filter(function (m) { return m.aktiv !== 'nem'; });
  const sajat = sajatId_(en, mt), lathato = {};
  lathatoMunkatarsak_(en).forEach(function (m) { if (!m.csakSzb) lathato[m.id] = true; });
  if (sajat) lathato[sajat] = true;
  const talalatok = [];
  mt.filter(function (m) { return lathato[m.id]; }).forEach(function (m) {
    let adat; try { adat = gyorsTar_('pipe_v1_' + m.id, function () { return pipelineAdat_(m); }, false); } catch (e) { return; }
    const f = adat.fejlec || [], ui = f.findIndex(function (h) { return /ügyfél neve/i.test(h); }), ti = f.findIndex(function (h) { return /telefon/i.test(h); }), tip = f.findIndex(function (h) { return /igényfelmérés vagy szerviz/i.test(h); });
    if (ui < 0) return;
    (adat.sorok || []).forEach(function (r, i) {
      const nev = String(r[ui] || '').trim(); if (!nev) return;
      const tel = ti > -1 ? String(r[ti] || '').replace(/\D/g, '') : '';
      if (egyszeru(nev).indexOf(kq) > -1 || (szamok.length >= 4 && tel.indexOf(szamok) > -1))
        talalatok.push({ munkatars_id: m.id, munkatars: m.nev, ugyfel: nev, datum: String(r[0] || '').slice(0, 12), tipus: tip > -1 ? String(r[tip] || '') : '', kulcs: (adat.kulcsok || [])[i] || '' });
    });
  });
  talalatok.sort(function (a, b) { return a.ugyfel.localeCompare(b.ugyfel, 'hu') || String(b.datum).localeCompare(String(a.datum)); });
  return { talalatok: talalatok.slice(0, 80), tobb: talalatok.length > 80, ossz: talalatok.length, q: String(q) };
}
function pipelineAdat_(m) {
  const ss = SpreadsheetApp.openById(ELEMZES_TABLAZAT_ID);
  if (!ss.getSheetByName('Összes')) return { forras: '', fejlec: [], helyek: [], sorok: [], sorszamok: [], kulcsok: [], alkalmak: [], sajatLap: false, ido: most_() };
  const L = elrendezes_(ss, m), forras = L.lap || L.osszes, cel = nevNorm_(m.nev);
  const ertek = forras.getDataRange().getDisplayValues();
  const idok = forras.getRange(1, 1, Math.max(1, ertek.length), 1).getValues();
  const oMap = L.extra ? osszesTerkep_(L) : null;
  const sorok = [], sorszamok = [], kulcsok = [];
  for (let i = 1; i < ertek.length; i++) {
    const r = ertek[i];
    if (String(r[0] || r[3] || '').trim() === '') continue;
    if (!L.lap && !(L.sMunk > -1 && nevNorm_(r[L.sMunk]) === cel)) continue;
    const kulcs = idoKulcs_(idok[i] ? idok[i][0] : '');
    const oSor = oMap ? oMap[kulcs + '|' + nevNorm_(r[L.sMunk]) + '|' + String(r[L.sUgyfel] || '').trim()] : null;
    sorok.push(virtSor_(L, r, oSor)); sorszamok.push(i + 1); kulcsok.push(kulcs);
  }
  const n = Math.max(0, sorok.length - 2000);
  return {
    forras: forras.getName().trim(), fejlec: L.oszl.map(function (c) { return c.nev; }), helyek: L.oszl.map(function (c) { return c.hol; }),
    sorok: sorok.slice(n), sorszamok: sorszamok.slice(n), kulcsok: kulcsok.slice(n),
    alkalmak: alkalmak_(ss, m.id), sajatLap: !!L.lap, ido: most_()
  };
}

/**
 * Oszlop-elrendezés: a munkatárs saját lapja (QUERY: az „Összes” űrlaposzlopai + kézi oszlopok) és az „Összes” lap.
 * Ha az űrlapba új kérdés kerül, az az „Összes” végére kerül, de a saját lap QUERY-je (A:V) nem hozza át – ezeket
 * az „Összes” egyező sorából olvassuk és oda írjuk („extra” oszlopok).
 * oszl: [{ nev, hol: 'u' (űrlap → „Összes”) | 's' (kézi → saját lap), oc: „Összes” oszlop (1-től), sc: saját lap oszlop (1-től, 0 = nincs) }]
 */
function elrendezes_(ss, m) {
  const lap = elemzesLap_(ss, m.nev) || sajatLapBiztos_(ss, m), osszes = ss.getSheetByName('Összes');
  if (!osszes) hiba_('Az „Összes” lap nem található.');
  const formN = urlapOszlopSzam_(osszes);
  const oFej = osszes.getRange(1, 1, 1, formN).getDisplayValues()[0].map(fejNorm_);
  const oszl = [];
  let k = 0;
  if (lap) {
    const sFej = lap.getRange(1, 1, 1, Math.max(1, lap.getLastColumn())).getDisplayValues()[0].map(fejNorm_);
    let sN = sFej.length; while (sN > 0 && !sFej[sN - 1]) sN--;
    while (k < sN && k < formN && sFej[k] === oFej[k]) k++;
    if (k < 4) k = Math.min(formN, sN, 22);   // a fejléc nem egyezik: a régi feltételezés (A–V)
    for (let i = 0; i < k; i++) oszl.push({ nev: sFej[i], hol: 'u', oc: i + 1, sc: i + 1 });
    for (let j = k; j < formN; j++) oszl.push({ nev: oFej[j], hol: 'u', oc: j + 1, sc: 0 });
    for (let i = k; i < sN; i++) oszl.push({ nev: sFej[i], hol: 's', oc: 0, sc: i + 1 });
  } else {
    k = formN;
    for (let j = 0; j < formN; j++) oszl.push({ nev: oFej[j], hol: 'u', oc: j + 1, sc: j + 1 });
  }
  function hol(re) { return oszl.findIndex(function (c) { return re.test(c.nev); }); }
  const L = { lap: lap, osszes: osszes, formN: formN, oFej: oFej, k: k, oszl: oszl, extra: oszl.some(function (c) { return c.hol === 'u' && !c.sc; }) };
  L.ugyfelI = hol(/ügyfél neve/i); L.munkI = hol(/^munkatárs/i);
  L.sUgyfel = L.ugyfelI > -1 ? oszl[L.ugyfelI].sc - 1 : -1; L.sMunk = L.munkI > -1 ? oszl[L.munkI].sc - 1 : -1;
  L.oUgyfel = oFej.findIndex(function (h) { return /ügyfél neve/i.test(h); }); L.oMunk = oFej.findIndex(function (h) { return /^munkatárs/i.test(h); });
  return L;
}
function fejNorm_(h) { return String(h == null ? '' : h).replace(/\s+/g, ' ').trim(); }
/** Az alkalmakkal vezetett oszlopok (kézzel nem írhatók): TA megvalósult, megkötött ES. */
function alkalomOszlop_(nev) { return /megval[oó]s[uú]lt/i.test(nev) || /megkötött es/i.test(nev); }
/** „Összes” sorai kulcs (időbélyeg|munkatárs|ügyfél) szerint, megjelenített értékekkel. */
function osszesTerkep_(L) {
  const n = L.osszes.getLastRow(), o = {};
  if (n < 2) return o;
  const nyers = L.osszes.getRange(2, 1, n - 1, 1).getValues(), disp = L.osszes.getRange(2, 1, n - 1, L.formN).getDisplayValues();
  disp.forEach(function (r, i) { o[idoKulcs_(nyers[i][0]) + '|' + nevNorm_(r[L.oMunk]) + '|' + String(r[L.oUgyfel] || '').trim()] = r; });
  return o;
}
/** Egy sor a weboldal oszloprendjében (saját/forrás lap sora + az „Összes” extra oszlopai). */
function virtSor_(L, r, oSor) {
  return L.oszl.map(function (c) { return String((c.sc ? r[c.sc - 1] : (oSor || [])[c.oc - 1]) == null ? '' : (c.sc ? r[c.sc - 1] : (oSor || [])[c.oc - 1])).trim(); });
}
/** Az elemzés sora az „Összes” lapon (időbélyeg + munkatárs + ügyfél egyezés, pontosan egy). */
function osszesSor_(L, kulcs, munkNev, ugyfel) {
  const n = L.osszes.getLastRow();
  const vals = n >= 2 ? L.osszes.getRange(2, 1, n - 1, L.formN).getValues() : [];
  const talalat = [];
  vals.forEach(function (r, i) { if (egyezik_(r, kulcs, L.oUgyfel, ugyfel) && nevNorm_(r[L.oMunk]) === nevNorm_(munkNev)) talalat.push(i + 2); });
  if (talalat.length !== 1) hiba_(talalat.length ? 'Az „Összes” lapon több azonos sor van (időbélyeg, munkatárs, ügyfél), ezért nem írtam bele.' : 'Ezt az elemzést nem találom az „Összes” lapon, ezért nem mentettem.');
  return talalat[0];
}
/** A forrás (saját vagy „Összes”) lap egy sora a weboldal oszloprendjében. */
function virtSorOlvas_(L, sor) {
  const forras = L.lap || L.osszes;
  const r = forras.getRange(sor, 1, 1, Math.max(1, forras.getLastColumn())).getDisplayValues()[0];
  let oSor = null;
  if (L.extra) {
    const kulcs = idoKulcs_(forras.getRange(sor, 1).getValue());
    try { oSor = L.osszes.getRange(osszesSor_(L, kulcs, r[L.sMunk], String(r[L.sUgyfel] || '').trim()), 1, 1, L.formN).getDisplayValues()[0]; } catch (e) { oSor = null; }
  }
  return virtSor_(L, r, oSor);
}

/**
 * Eredményjelző a pipeline-ból: minden aktív munkatárs elemzéseinek számai (ügyféladat nélkül).
 * Soronként: [dátum 'ÉÉÉÉ-HH-NN', TA időpont 0/1, ajánlás, munkatársi ajánlás, egység kilátás, TA megvalósult 0/1, megkötött ES, spec ES,
 *             típus: 'I' igényfelmérés (vagy üres) | 'S' szerviz | 'P' specialista időpont].
 */
/** Meglepetés időszak (dec. 15. – dec. 20.): az összesített eredmények csak adminnak és megfigyelőnek. */
function meglepetesIdo_() { const m = new Date(); return m >= new Date(2026, 11, 15) && m < new Date(2026, 11, 21); }
function pipelineOsszesito_(en, friss) {
  if (meglepetesIdo_() && !latMindent_(en)) return { rejtve: true, mindent: false, munkatarsak: [], celok: [], prezik: [], admin: false, ido: most_() };
  const munkatarsak = gyorsTar_('osz_v1', osszesitoAdat_, friss);
  const celok = sorok_('Célok').map(function (c) { return { munkatars_id: c.munkatars_id, honap: c.honap, cel: c.cel, vallalas: c.vallalas, korrekcio: c.korrekcio || '' }; });
  // Rögzített prezik (csapatépítés) – csak dátum és jelölések, az interjú időpontok nem
  const prezik = sorok_('Prezik').map(function (x) { return [x.munkatars_id, x.datum, x.jelolesek || '']; });
  return { munkatarsak: munkatarsak.lista, celok: celok, prezik: prezik, admin: en.szerep === 'admin', mindent: latMindent_(en), ido: munkatarsak.ido };
}

function osszesitoAdat_() {
  const mt = sorok_('Munkatársak').filter(function (m) { return m.aktiv !== 'nem'; });
  const ss = SpreadsheetApp.openById(ELEMZES_TABLAZAT_ID), lapok = ss.getSheets();
  const cache = {};
  function ertekek(lap) { const n = lap.getName(); return cache[n] || (cache[n] = lap.getDataRange().getDisplayValues()); }
  function oszlop(fej, re) { for (let i = 0; i < fej.length; i++) if (re.test(fej[i])) return i; return -1; }
  function igen(v) { return /^(igen|true|yes|x|✓)/i.test(String(v || '').trim()) ? 1 : 0; }
  function szam(v) { const n = parseFloat(String(v || '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; }
  const osszesLap = lapok.filter(function (l) { return l.getName().trim() === 'Összes'; })[0] || null;
  // Leadott ES a tanácsadások dátuma szerint: munkatárs|kulcs|ügyfél → [{ datum, es }]
  const alk = {};
  utoSorok_(ss).forEach(function (a) {
    const es = parseFloat(String(a.es).replace(',', '.')) || 0; if (!es) return;
    const k = a.munkatars_id + '|' + a.kulcs + '|' + String(a.ugyfel).trim();
    (alk[k] = alk[k] || []).push({ datum: String(a.datum), es: es });
  });
  const idoCache = {};
  function idok(lap) { const n = lap.getName(); return idoCache[n] || (idoCache[n] = lap.getRange(1, 1, Math.max(1, lap.getLastRow()), 1).getValues()); }
  const munkatarsak = mt.map(function (m) {
    const cel = nevNorm_(m.nev);
    const lap = lapok.filter(function (l) { return l.getName().trim() !== 'Összes' && nevNorm_(l.getName()) === cel; })[0] || null;
    const forras = lap || osszesLap, sorok = [], leadasok = [];
    if (forras) {
      const e = ertekek(forras), nyers = idok(forras), f = (e[0] || []).map(function (h) { return String(h).replace(/\s+/g, ' ').trim(); });
      const O = {
        datum: oszlop(f, /^időbélyeg/i), ugyfel: oszlop(f, /ügyfél neve/i), munk: oszlop(f, /^munkatárs/i), taIdo: oszlop(f, /tanácsadás időpont/i),
        ajanlas: oszlop(f, /^hány db/i), mtAjanlas: oszlop(f, /munkatársi ajánlás/i), kilatas: oszlop(f, /kilátás/i),
        taMeg: oszlop(f, /megval[oó]s[uú]lt/i), megkotott: oszlop(f, /megkötött es/i), specEs: oszlop(f, /spec\.?\s*es/i),
        tipus: oszlop(f, /igényfelmérés vagy szerviz/i)
      };
      function g(r, i) { return i > -1 ? r[i] : ''; }
      for (let i = 1; i < e.length; i++) {
        const r = e[i];
        if (String(r[0] || r[3] || '').trim() === '') continue;
        if (!lap && !(O.munk > -1 && nevNorm_(r[O.munk]) === cel)) continue;
        const d = /^(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/.exec(String(g(r, O.datum)));
        // A megkötött ES-ből a tanácsadásokkal rögzített rész a tanácsadás dátumához számít (leadasok),
        // a maradék (régi, kézzel beírt) az elemzés dátumához.
        const al = alk[m.id + '|' + idoKulcs_(nyers[i] ? nyers[i][0] : '') + '|' + String(g(r, O.ugyfel)).trim()] || [];
        let alSum = 0; al.forEach(function (x) { alSum += x.es; leadasok.push([x.datum, x.es]); });
        const megk = Math.max(0, Math.round((szam(g(r, O.megkotott)) - alSum) * 100) / 100);
        sorok.push([d ? d[1] + '-' + ('0' + d[2]).slice(-2) + '-' + ('0' + d[3]).slice(-2) : '', igen(g(r, O.taIdo)), szam(g(r, O.ajanlas)), szam(g(r, O.mtAjanlas)),
          szam(g(r, O.kilatas)), igen(g(r, O.taMeg)), megk, szam(g(r, O.specEs)),
          /szerviz/i.test(String(g(r, O.tipus))) ? 'S' : /specialista/i.test(String(g(r, O.tipus))) ? 'P' : 'I']);
      }
    }
    return { id: m.id, nev: m.nev, csapat: m.csapat || '', pozicio: m.pozicio || '', sorok: sorok, leadasok: leadasok };
  });
  return { lista: munkatarsak, ido: most_() };
}

/**
 * Termelési havi cél és vállalás (ES) munkatársanként – csak az admin állíthatja.
 * k: { honap: 'ÉÉÉÉ-HH', lista: [{ munkatars_id, cel, vallalas }] } (üres érték = nincs megadva)
 */
function celokMent_(en, k) {
  admin_(en);
  const honap = String(k.honap || '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(honap)) hiba_('Hibás hónap.');
  const ervenyes = {};
  sorok_('Munkatársak').forEach(function (m) { ervenyes[m.id] = true; });
  function szam(v) {
    const t = String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.');
    if (t === '') return '';
    const n = Number(t);
    if (!isFinite(n) || n < 0 || n > 100000) hiba_('Hibás szám: ' + v);
    return String(Math.round(n * 100) / 100);
  }
  const meglevo = {};
  sorok_('Célok').forEach(function (c) { if (c.honap === honap) meglevo[c.munkatars_id] = c; });
  let db = 0;
  (k.lista || []).forEach(function (x) {
    if (!ervenyes[x.munkatars_id]) return;
    const adat = { cel: szam(x.cel), vallalas: szam(x.vallalas), modositva: most_(), szerzo: en.email }, m = meglevo[x.munkatars_id];
    if (m) { if (m.cel === adat.cel && m.vallalas === adat.vallalas) return; frissit_('Célok', m._sor, adat); }
    else { if (adat.cel === '' && adat.vallalas === '') return; adat.munkatars_id = x.munkatars_id; adat.honap = honap; hozzaad_('Célok', adat); }
    db++;
  });
  return { ok: true, mentve: db };
}

/**
 * Havi korrekció (csak admin): munkatársanként a termelési hónap valós leadott ES-e, ami felülírja az Ügyfeleim-ből
 * számoltat (Havi teljesítmények, Év végi rekord, Fiókvezetői mérés). k: { honap: 'ÉÉÉÉ-HH', lista: [{ munkatars_id, korrekcio }] } – üres = nincs korrekció.
 */
function korrekcioMent_(en, k) {
  admin_(en);
  const honap = String(k.honap || '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(honap)) hiba_('Hibás hónap.');
  const ervenyes = {};
  sorok_('Munkatársak').forEach(function (m) { ervenyes[m.id] = true; });
  ervenyes._BL = true;   // Felber BL összesen (csapatbontás nélküli havi korrekció)
  function szam(v) {
    const t = String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.');
    if (t === '') return '';
    const n = Number(t);
    if (!isFinite(n) || n < 0 || n > 100000) hiba_('Hibás szám: ' + v);
    return String(Math.round(n * 100) / 100);
  }
  const meglevo = {};
  sorok_('Célok').forEach(function (c) { if (c.honap === honap) meglevo[c.munkatars_id] = c; });
  let db = 0;
  (k.lista || []).forEach(function (x) {
    if (!ervenyes[x.munkatars_id]) return;
    const kv = szam(x.korrekcio), m = meglevo[x.munkatars_id];
    if (m) { if ((m.korrekcio || '') === kv) return; frissit_('Célok', m._sor, { korrekcio: kv, modositva: most_(), szerzo: en.email }); }
    else { if (kv === '') return; hozzaad_('Célok', { munkatars_id: x.munkatars_id, honap: honap, cel: '', vallalas: '', korrekcio: kv, modositva: most_(), szerzo: en.email }); }
    db++;
  });
  gyorsTarTorol_();
  return { ok: true, mentve: db };
}

/** Pipeline olvasás/írás joga: aki a munkatársat látja; a vezető a saját lapját is. */
function pipelineJog_(en, mtId) {
  if (en.szerep === 'vezeto' && mtId && mtId === sajatId_(en)) return;
  kell_(en, mtId);
  // akit csak felettesként lát, annak csak a Kontroll SZB-jéhez fér hozzá
  if (en.szerep === 'vezeto' && lathatoMunkatarsak_(en).some(function (m) { return m.id === mtId && m.csakSzb; })) hiba_('Ennek a munkatársnak csak a Kontroll SZB-jét látod.');
}
function elemzesLap_(ss, nev) {
  const cel = nevNorm_(nev);
  return ss.getSheets().filter(function (s) { return s.getName().trim() !== 'Összes' && nevNorm_(s.getName()) === cel; })[0] || null;
}
/**
 * Új munkatárs saját lapja az Elemzés összegzőben: a „Sablon” lap másolata a munkatárs nevével, A1-ben a QUERY-vel
 * (az „Összes” B oszlopában szereplő névírással, ha már van ott sora). A már rögzített tanácsadásokból kitölti a
 * „TA megvalósult” és a „Megkötött ES” oszlopot, hogy a meglévő ügyfelek is jól látszódjanak. Ha nincs „Sablon”, nem csinál semmit.
 */
function sajatLapBiztos_(ss, m) {
  try { return sajatLapLetrehoz_(ss, m); } catch (e) { Logger.log('Saját lap létrehozása: ' + (e && e.message || e)); return null; }
}
function sajatLapLetrehoz_(ss, m) {
  const sablon = ss.getSheetByName('Sablon'), osszes = ss.getSheetByName('Összes'), nev = String(m && m.nev || '').trim();
  if (!sablon || !osszes || !nev || (m.aktiv && m.aktiv === 'nem')) return null;
  const cel = nevNorm_(nev), n = osszes.getLastRow();
  const fej = osszes.getRange(1, 1, 1, Math.max(1, osszes.getLastColumn())).getDisplayValues()[0];
  const oMunk = fej.findIndex(function (h) { return /^munkatárs/i.test(String(h).trim()); });
  let bNev = nev;
  if (oMunk > -1 && n >= 2) {
    const t = osszes.getRange(2, oMunk + 1, n - 1, 1).getValues().map(function (r) { return String(r[0]).trim(); }).filter(function (x) { return x && nevNorm_(x) === cel; });
    if (t.length) bNev = t[t.length - 1];
  }
  let lap;
  try {
    lap = sablon.copyTo(ss);
    lap.setName(nev);
  } catch (e) {
    // közben más már létrehozta (vagy foglalt a név): a másolatot eltávolítjuk, és a meglévőt használjuk
    try { if (lap && lap.getName() !== nev) ss.deleteSheet(lap); } catch (e2) {}
    return elemzesLap_(ss, nev);
  }
  if (lap.isSheetHidden()) lap.showSheet();
  lap.getRange(1, 1).setFormula("=QUERY('Összes'!A:V; \"SELECT * WHERE B = '" + bNev.replace(/'/g, "''") + "'\"; 1)");
  SpreadsheetApp.flush();
  try {
    const sf = lap.getRange(1, 1, 1, lap.getLastColumn()).getDisplayValues()[0];
    const iMeg = sf.findIndex(function (h) { return /megval[oó]s[uú]lt/i.test(h); }), iEs = sf.findIndex(function (h) { return /megkötött es/i.test(h); });
    const iUgyfel = sf.findIndex(function (h) { return /ügyfél neve/i.test(h); });
    const utolso = lap.getLastRow();
    if (utolso >= 2 && iUgyfel > -1 && (iMeg > -1 || iEs > -1)) {
      const alk = {};
      utoSorok_(ss).filter(function (a) { return a.munkatars_id === m.id; }).forEach(function (a) {
        const k = a.kulcs + '|' + String(a.ugyfel).trim(), x = alk[k] || (alk[k] = { meg: false, es: 0 });
        if (a.eredmeny === 'Megvalósult') x.meg = true;
        x.es += parseFloat(String(a.es).replace(',', '.')) || 0;
      });
      const idok = lap.getRange(2, 1, utolso - 1, 1).getValues(), ugyf = lap.getRange(2, iUgyfel + 1, utolso - 1, 1).getDisplayValues();
      idok.forEach(function (r, i) {
        const x = alk[idoKulcs_(r[0]) + '|' + String(ugyf[i][0]).trim()]; if (!x) return;
        if (iMeg > -1 && x.meg) lap.getRange(i + 2, iMeg + 1).setValue(true);
        if (iEs > -1 && x.es > 0) lap.getRange(i + 2, iEs + 1).setValue(Math.round(x.es * 100) / 100);
      });
    }
  } catch (e) { Logger.log('Saját lap kitöltése: ' + (e && e.message || e)); }
  return lap;
}
/** Az űrlapból jövő oszlopok száma (az „Összes” lap fejléce, alapesetben A–V = 22). */
function urlapOszlopSzam_(osszes) {
  if (!osszes) return 22;
  const fej = osszes.getRange(1, 1, 1, Math.max(1, osszes.getLastColumn())).getDisplayValues()[0];
  let n = fej.length; while (n > 0 && !String(fej[n - 1]).trim()) n--;
  return n || 22;
}
function idoKulcs_(v) { return v instanceof Date ? 'd' + v.getTime() : 's' + String(v == null ? '' : v).trim(); }
function egyezik_(sorErtek, kulcs, ugyfelI, ugyfel) {
  return idoKulcs_(sorErtek[0]) === String(kulcs) && (ugyfelI < 0 || String(sorErtek[ugyfelI] == null ? '' : sorErtek[ugyfelI]).trim() === String(ugyfel || '').trim());
}

/**
 * Elemzés szerkesztése. k: { munkatars_id, sor, kulcs, ugyfel, valtozasok: [{ o: oszlopIndex, pipa: true|false|null } | { o, ertek }] }
 * Az o a weboldal oszloprendje (elrendezes_). Az űrlap-oszlopok az „Összes” lap egyező sorába kerülnek (a saját lapot
 * a QUERY tölti), a kézi oszlopok a munkatárs saját lapjának sorába. A TA megvalósult és a megkötött ES csak
 * tanácsadás rögzítésével változik.
 */
function pipelineMent_(en, k) {
  pipelineJog_(en, k.munkatars_id);
  const m = sorok_('Munkatársak').filter(function (x) { return x.id === k.munkatars_id; })[0];
  if (!m) hiba_('A munkatárs nem található.');
  const valt = Array.isArray(k.valtozasok) ? k.valtozasok.slice(0, 60) : [];
  if (!valt.length) hiba_('Nincs mit menteni.');
  const ss = SpreadsheetApp.openById(ELEMZES_TABLAZAT_ID), L = elrendezes_(ss, m), forras = L.lap || L.osszes;
  const sor = Math.floor(Number(k.sor));
  if (!(sor >= 2 && sor <= forras.getLastRow())) hiba_('A sor nem található. Frissítsd az elemzés összegzőt (↻), és próbáld újra.');
  const sorErtek = forras.getRange(sor, 1, 1, Math.max(1, forras.getLastColumn())).getValues()[0];
  if (!egyezik_(sorErtek, k.kulcs, L.sUgyfel, k.ugyfel)) hiba_('A táblázat ezen sora időközben megváltozott, ezért nem mentettem. Frissítsd az elemzés összegzőt (↻), és próbáld újra.');
  if (!L.lap && L.sMunk > -1 && nevNorm_(sorErtek[L.sMunk]) !== nevNorm_(m.nev)) hiba_('Ez a sor nem ehhez a munkatárshoz tartozik.');
  valt.forEach(function (v) {
    v.o = Math.floor(Number(v.o));
    if (!(v.o >= 0 && v.o < L.oszl.length)) hiba_('Ismeretlen oszlop.');
    if (v.o === 0 || v.o === L.munkI) hiba_('Az időbélyeg és a munkatárs neve nem módosítható.');
    if (L.oszl[v.o].hol === 's' && alkalomOszlop_(L.oszl[v.o].nev)) hiba_('A „' + L.oszl[v.o].nev + '” a tanácsadások rögzítésével változik, kézzel nem írható.');
  });
  const urlap = valt.filter(function (v) { return L.oszl[v.o].hol === 'u'; }), kezi = valt.filter(function (v) { return L.oszl[v.o].hol === 's'; });
  if (urlap.length) {
    const celSor = L.lap ? osszesSor_(L, k.kulcs, sorErtek[L.sMunk], String(sorErtek[L.sUgyfel] || '').trim()) : sor;
    urlap.forEach(function (v) { irCella_(L.osszes, celSor, L.oszl[v.o].oc, v, L.oszl[v.o].nev); });
  }
  kezi.forEach(function (v) { irCella_(L.lap, sor, L.oszl[v.o].sc, v, L.oszl[v.o].nev); });
  const ugyfel = String(sorErtek[L.sUgyfel] || k.ugyfel || '').trim();
  // Minőség-ellenőrző hívás: „igen” → értesítés a közvetlen vezetőnek; „nem”/üres → a nyitott értesítés törlése.
  valt.forEach(function (v) {
    if (!/min\.?\s*ell/i.test(L.oszl[v.o].nev || '') || !Object.prototype.hasOwnProperty.call(v, 'pipa')) return;
    if (v.pipa === true) minEllErtesites_(en, m, k.kulcs, ugyfel); else minEllErtesitesTorol_(m.id, k.kulcs);
  });
  SpreadsheetApp.flush();
  gyorsTarTorol_(m.id);
  return { ok: true, sor: virtSorOlvas_(L, sor), kulcs: idoKulcs_(forras.getRange(sor, 1).getValue()) };
}

/** Egy cella írása: jelölőnégyzetbe igaz/hamis, legördülőbe a lista megfelelő eleme, máshova szöveg vagy szám. */
function irCella_(lap, sor, oszlop, v, fejlec) {
  const cella = lap.getRange(sor, oszlop);
  if (Object.prototype.hasOwnProperty.call(v, 'pipa')) {
    const dv = cella.getDataValidation(), tip = dv ? dv.getCriteriaType() : null, T = SpreadsheetApp.DataValidationCriteria;
    if (tip === T.CHECKBOX) { cella.setValue(v.pipa === true); return; }
    if (tip === T.VALUE_IN_LIST && v.pipa !== null) {
      const lista = (dv.getCriteriaValues()[0] || []).map(String);
      const elem = lista.filter(function (x) { return v.pipa ? /^(igen|yes|true|x|✓|kell)/i.test(x.trim()) : /^(nem|no|false)/i.test(x.trim()); })[0];
      if (elem) { cella.setValue(elem); return; }
    }
    cella.setValue(v.pipa === true ? 'Igen' : v.pipa === false ? 'Nem' : '');
    return;
  }
  const s = String(v.ertek == null ? '' : v.ertek).slice(0, 5000), t = s.trim();
  if (!/telefon/i.test(fejlec || '') && /^-?(0|[1-9]\d*)([.,]\d+)?$/.test(t)) { cella.setValue(Number(t.replace(',', '.'))); return; }
  cella.setValue(/^[=+\-@]/.test(s) ? "'" + s : s);
}

/**
 * Új ügyfél (elemzés) felvétele. k: { munkatars_id, mezok: [{ o, ertek } | { o, pipa }] } (o: a weboldal oszloprendje)
 * Az űrlap-oszlopok új sorként az „Összes” lap végére kerülnek (időbélyeg = most, munkatárs = a saját lap
 * QUERY-jében szereplő név), a kézi oszlopok a munkatárs saját lapjának az új ügyfélhez tartozó sorába.
 * Ha a saját lapon az a sor a kézi oszlopokban nem üres (elcsúszott adat), nem ír semmit.
 */
function pipelineUj_(en, k) {
  pipelineJog_(en, k.munkatars_id);
  const m = sorok_('Munkatársak').filter(function (x) { return x.id === k.munkatars_id; })[0];
  if (!m) hiba_('A munkatárs nem található.');
  const mezok = Array.isArray(k.mezok) ? k.mezok.slice(0, 80) : [];
  const ss = SpreadsheetApp.openById(ELEMZES_TABLAZAT_ID), L = elrendezes_(ss, m), osszes = L.osszes, lap = L.lap;
  if (L.oUgyfel < 0 || L.oMunk < 0 || L.ugyfelI < 0) hiba_('Az „Összes” lap fejléce nem a megszokott (hiányzik az ügyfél neve vagy a munkatárs).');
  mezok.forEach(function (v) {
    v.o = Math.floor(Number(v.o));
    if (!(v.o > 0 && v.o < L.oszl.length && v.o !== L.munkI)) hiba_('Az időbélyeg és a munkatárs nevét a rendszer tölti ki.');
    if (L.oszl[v.o].hol === 's' && alkalomOszlop_(L.oszl[v.o].nev)) hiba_('A „' + L.oszl[v.o].nev + '” a tanácsadások rögzítésével változik.');
  });
  const ugyfelMezo = mezok.filter(function (v) { return v.o === L.ugyfelI; })[0];
  const ugyfel = ugyfelMezo ? String(ugyfelMezo.ertek || '').trim() : '';
  if (!ugyfel) hiba_('Add meg az ügyfél nevét.');

  // A munkatárs neve úgy, ahogy a saját lapja QUERY-je keresi (pl. „Molnár Andus”).
  let bNev = m.nev;
  const lapNev = lap ? lapNevek_(lap) : [];
  if (lapNev.length) bNev = lapNev[lapNev.length - 1];
  const urlap = mezok.filter(function (v) { return L.oszl[v.o].hol === 'u'; }), kezi = mezok.filter(function (v) { return L.oszl[v.o].hol === 's'; });
  let celSajat = 0;
  if (lap) {
    celSajat = lapSorokSzama_(osszes, L.oMunk, lapNev.length ? lapNev : [bNev]) + 2;   // fejléc + a lapon látszó sorok után
    const oszlopN = lap.getLastColumn();
    if (oszlopN > L.k) {
      const kez = lap.getRange(celSajat, L.k + 1, 1, oszlopN - L.k).getValues()[0];
      if (kez.some(function (c) { return c !== '' && c !== null && c !== false; }))
        hiba_('A munkatárs lapján az új ügyfél helyén (' + celSajat + '. sor) már van kézi adat, ezért nem vettem fel, nehogy összekeveredjen. Nézd meg a táblázatban.');
    }
  } else if (kezi.length) {
    hiba_('Ennek a munkatársnak nincs saját lapja az Elemzés összegzőben, ezért csak az űrlapmezők tölthetők ki.');
  }
  const ujSor = osszes.getLastRow() + 1;
  osszes.getRange(ujSor, 1).setValue(new Date());
  osszes.getRange(ujSor, L.oMunk + 1).setValue(bNev);
  urlap.forEach(function (v) { irCella_(osszes, ujSor, L.oszl[v.o].oc, v, L.oszl[v.o].nev); });
  SpreadsheetApp.flush();
  const kulcs = idoKulcs_(osszes.getRange(ujSor, 1).getValue());
  const valtMinEll = mezok.filter(function (v) { return v.pipa === true && /min\.?\s*ell/i.test(L.oszl[v.o].nev || ''); });
  if (!lap) {
    valtMinEll.forEach(function () { minEllErtesites_(en, m, kulcs, ugyfel); });
    gyorsTarTorol_(m.id);
    const sor0 = virtSorOlvas_(L, ujSor);
    bdDuplikacioCsendes_(m, ss);
    return { ok: true, sor: sor0, sorszam: ujSor, kulcs: kulcs, pipeline: pipeline_(en, m.id, true) };
  }
  const ell = lap.getRange(celSajat, 1, 1, Math.max(1, lap.getLastColumn())).getValues()[0];
  if (!egyezik_(ell, kulcs, L.sUgyfel, ugyfel)) {
    gyorsTarTorol_(m.id);
    return { ok: true, ujratoltes: true, figyelem: 'Az ügyfél bekerült az „Összes” lapra, de a munkatárs lapján nem ott jelent meg, ahol vártam, ezért a kézi mezőket nem írtam be. Frissítsd az elemzés összegzőt, és töltsd ki őket szerkesztéssel.' };
  }
  kezi.forEach(function (v) { irCella_(lap, celSajat, L.oszl[v.o].sc, v, L.oszl[v.o].nev); });
  valtMinEll.forEach(function () { minEllErtesites_(en, m, kulcs, ugyfel); });
  SpreadsheetApp.flush();
  gyorsTarTorol_(m.id);
  const sor1 = virtSorOlvas_(L, celSajat);
  bdDuplikacioCsendes_(m, ss);
  return { ok: true, sor: sor1, sorszam: celSajat, kulcs: kulcs, pipeline: pipeline_(en, m.id, true) };
}

/* ================= utókövetés: tanácsadás-alkalmak ================= */

/** Az „Utókövetés” lap az Elemzés összegzőben (ha nincs, létrehozza). */
function utoLap_(ss) {
  let lap = ss.getSheetByName('Utókövetés');
  if (!lap) {
    lap = ss.insertSheet('Utókövetés');
    lap.getRange(1, 1, 1, UTOKOVETES_FEJ.length).setValues([UTOKOVETES_FEJ]).setFontWeight('bold');
    lap.setFrozenRows(1);
    lap.getRange(1, 1, lap.getMaxRows(), UTOKOVETES_FEJ.length).setNumberFormat('@');
  }
  return lap;
}
function utoSorok_(ss) {
  const lap = ss.getSheetByName('Utókövetés');
  if (!lap || lap.getLastRow() < 2) return [];
  return lap.getRange(2, 1, lap.getLastRow() - 1, UTOKOVETES_FEJ.length).getValues().map(function (r, i) {
    const o = { _sor: i + 2 };
    UTOKOVETES_FEJ.forEach(function (h, j) { o[h] = r[j] === null || r[j] === undefined ? '' : String(r[j]); });
    return o;
  }).filter(function (o) { return o.id; });
}
function alkalmak_(ss, mtId) {
  return utoSorok_(ss).filter(function (a) { return a.munkatars_id === mtId; }).map(function (a) {
    return { id: a.id, kulcs: a.kulcs, ugyfel: a.ugyfel, datum: a.datum, eredmeny: a.eredmeny, es: a.es, jegyzet: a.jegyzet, rogzitve: a.rogzitve, szerzo: a.szerzo };
  });
}
/** A munkatárs lapján az elemzés sora (időbélyeg + ügyfél), a megadott sorral kezdve. */
function forrasSor_(L, sor, kulcs, ugyfel) {
  const forras = L.lap || L.osszes;
  if (sor >= 2 && sor <= forras.getLastRow() && egyezik_(forras.getRange(sor, 1, 1, Math.max(1, forras.getLastColumn())).getValues()[0], kulcs, L.sUgyfel, ugyfel)) return sor;
  const n = forras.getLastRow(), vals = n >= 2 ? forras.getRange(2, 1, n - 1, Math.max(1, forras.getLastColumn())).getValues() : [];
  const t = [];
  vals.forEach(function (r, i) { if (egyezik_(r, kulcs, L.sUgyfel, ugyfel)) t.push(i + 2); });
  return t.length === 1 ? t[0] : 0;
}
/** A TA megvalósult és a megkötött ES a saját lapon az alkalmakból: igaz, ha van megvalósult alkalom; ES: hozzáadás/levonás. */
function alkalomKihat_(L, sor, esValtozas, vanMegvalosult) {
  if (!L.lap || !sor) return;
  L.oszl.forEach(function (c) {
    if (c.hol !== 's') return;
    if (/megval[oó]s[uú]lt/i.test(c.nev) && vanMegvalosult !== null) irCella_(L.lap, sor, c.sc, { pipa: vanMegvalosult }, c.nev);
    if (/megkötött es/i.test(c.nev) && esValtozas) {
      const cella = L.lap.getRange(sor, c.sc), regi = parseFloat(String(cella.getValue()).replace(/\s/g, '').replace(',', '.')) || 0;
      const uj = Math.round((regi + esValtozas) * 100) / 100;
      cella.setValue(uj > 0 ? uj : '');
    }
  });
}
/** A saját lapon az elemzés sorában álló megkötött ES (0, ha nincs ilyen oszlop vagy üres). */
function sorMegkotott_(L, sor) {
  let v = 0;
  if (!L.lap || !sor) return 0;
  L.oszl.forEach(function (c) {
    if (c.hol === 's' && /megkötött es/i.test(c.nev)) v = parseFloat(String(L.lap.getRange(sor, c.sc).getValue()).replace(/\s/g, '').replace(',', '.')) || 0;
  });
  return v;
}
function esSzam_(v) {
  const t = String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.');
  if (t === '') return 0;
  const n = Number(t);
  if (!isFinite(n) || n < 0 || n > 100000) hiba_('Hibás ES: ' + v);
  return Math.round(n * 100) / 100;
}
/**
 * Utókövetés-alkalom eredménye: tanácsadás (Megvalósult/Elmaradt), szerviz 2.0 időpont (Tervezett/Megvalósult/Elmaradt),
 * „Szerviz” = a szerviz felvételekor leadott ES (nem pipálja a TA megvalósultat).
 */
const ALKALOM_EREDMENY = ['Megvalósult', 'Elmaradt', 'Tervezett', 'Szerviz'];
/** Tanácsadás rögzítése egy meglévő elemzéshez. k: { munkatars_id, sor, kulcs, ugyfel, datum: 'ÉÉÉÉ-HH-NN', eredmeny: 'Megvalósult'|'Elmaradt', es, jegyzet } */
function alkalomUj_(en, k) {
  pipelineJog_(en, k.munkatars_id);
  const m = sorok_('Munkatársak').filter(function (x) { return x.id === k.munkatars_id; })[0];
  if (!m) hiba_('A munkatárs nem található.');
  const datum = String(k.datum || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) hiba_('Add meg a tanácsadás dátumát.');
  const eredmeny = ALKALOM_EREDMENY.indexOf(k.eredmeny) > -1 ? k.eredmeny : hiba_('Válaszd ki, megvalósult-e a tanácsadás.');
  const es = esSzam_(k.es), jegyzet = String(k.jegyzet || '').trim().slice(0, 2000);
  if (es && eredmeny !== 'Megvalósult' && eredmeny !== 'Szerviz') hiba_('Leadott ES csak megvalósult időponthoz tartozhat.');
  const ss = SpreadsheetApp.openById(ELEMZES_TABLAZAT_ID), L = elrendezes_(ss, m);
  const ugyfel = String(k.ugyfel || '').trim();
  const sor = forrasSor_(L, Math.floor(Number(k.sor)), k.kulcs, ugyfel);
  if (!sor) hiba_('Ezt az elemzést nem találom a táblázatban. Frissítsd az elemzés összegzőt (↻), és próbáld újra.');
  // Duplázás elleni védelem: ha az elemzés sorában már van olyan megkötött ES, ami nincs leadásként rögzítve
  // (pl. a felvételkor vagy kézzel beírva), meg kell mondani, hogy az új leadás ugyanaz-e (áthelyezés), vagy egy újabb.
  let esValt = es;
  if (es && L.lap) {
    const rogzitett = utoSorok_(ss).filter(function (x) { return x.munkatars_id === m.id && x.kulcs === String(k.kulcs) && String(x.ugyfel).trim() === ugyfel; })
      .reduce(function (s, x) { return s + (parseFloat(String(x.es).replace(',', '.')) || 0); }, 0);
    const szabad = Math.round((sorMegkotott_(L, sor) - rogzitett) * 100) / 100;
    if (szabad > 0) {
      if (k.meglevo === 'atvesz') esValt = Math.max(0, Math.round((es - szabad) * 100) / 100);
      else if (k.meglevo !== 'uj') hiba_('Ennél az ügyfélnél már be van írva ' + szabad + ' ES (dátum nélkül, az elemzés napjához számít). Ez ugyanaz a leadás, vagy egy újabb, további ES?', 'meglevo');
    }
  }
  const lap = utoLap_(ss), id = ujId_();
  const sorAdat = [id, m.id, ugyfel, String(k.kulcs), datum, eredmeny, es ? String(es) : '', jegyzet, most_(), en.email].map(cella_);
  lap.getRange(lap.getLastRow() + 1, 1, 1, UTOKOVETES_FEJ.length).setNumberFormat('@').setValues([sorAdat]);
  alkalomKihat_(L, L.lap ? sor : 0, esValt, eredmeny === 'Megvalósult' ? true : null);
  SpreadsheetApp.flush();
  gyorsTarTorol_(m.id);
  return { ok: true, id: id, pipeline: pipeline_(en, m.id, true) };
}
/**
 * Tanácsadás módosítása. k: { munkatars_id, id, datum, eredmeny, es, jegyzet }
 * A megkötött ES a különbséggel változik; a TA megvalósult igaz, ha az ügyfélnek van megvalósult tanácsadása.
 */
function alkalomMod_(en, k) {
  pipelineJog_(en, k.munkatars_id);
  const m = sorok_('Munkatársak').filter(function (x) { return x.id === k.munkatars_id; })[0];
  if (!m) hiba_('A munkatárs nem található.');
  const datum = String(k.datum || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) hiba_('Add meg a tanácsadás dátumát.');
  const eredmeny = ALKALOM_EREDMENY.indexOf(k.eredmeny) > -1 ? k.eredmeny : hiba_('Válaszd ki, megvalósult-e a tanácsadás.');
  const es = esSzam_(k.es), jegyzet = String(k.jegyzet || '').trim().slice(0, 2000);
  if (es && eredmeny !== 'Megvalósult' && eredmeny !== 'Szerviz') hiba_('Leadott ES csak megvalósult időponthoz tartozhat.');
  const ss = SpreadsheetApp.openById(ELEMZES_TABLAZAT_ID), osszes = utoSorok_(ss);
  const a = osszes.filter(function (x) { return x.id === k.id && x.munkatars_id === m.id; })[0];
  if (!a) hiba_('Ez a tanácsadás már nem létezik.');
  const L = elrendezes_(ss, m), sor = L.lap ? forrasSor_(L, 0, a.kulcs, a.ugyfel) : 0;
  const tobbi = osszes.filter(function (x) { return x.id !== a.id && x.munkatars_id === m.id && x.kulcs === a.kulcs && x.ugyfel === a.ugyfel; });
  const vanMeg = eredmeny === 'Megvalósult' || tobbi.some(function (x) { return x.eredmeny === 'Megvalósult'; });
  const lap = ss.getSheetByName('Utókövetés'), ui = UTOKOVETES_FEJ.indexOf.bind(UTOKOVETES_FEJ);
  const r = lap.getRange(a._sor, 1, 1, UTOKOVETES_FEJ.length), ertek = r.getValues()[0];
  ertek[ui('datum')] = datum; ertek[ui('eredmeny')] = eredmeny; ertek[ui('es')] = es ? String(es) : ''; ertek[ui('jegyzet')] = jegyzet;
  r.setNumberFormat('@').setValues([ertek.map(cella_)]);
  // a pipát csak akkor vesszük le, ha épp ez volt a megvalósult tanácsadás, és nem maradt másik
  alkalomKihat_(L, sor, Math.round((es - (parseFloat(a.es) || 0)) * 100) / 100, vanMeg ? true : (a.eredmeny === 'Megvalósult' ? false : null));
  SpreadsheetApp.flush();
  gyorsTarTorol_(m.id);
  return { ok: true, pipeline: pipeline_(en, m.id, true) };
}
/** Tanácsadás törlése (elírás javítására): levonja az ES-t, és ha nem marad megvalósult alkalom, a TA megvalósult pipát leveszi. */
function alkalomTorol_(en, k) {
  pipelineJog_(en, k.munkatars_id);
  const m = sorok_('Munkatársak').filter(function (x) { return x.id === k.munkatars_id; })[0];
  if (!m) hiba_('A munkatárs nem található.');
  const ss = SpreadsheetApp.openById(ELEMZES_TABLAZAT_ID), osszes = utoSorok_(ss);
  const a = osszes.filter(function (x) { return x.id === k.id && x.munkatars_id === m.id; })[0];
  if (!a) hiba_('Ez a tanácsadás már nem létezik.');
  const L = elrendezes_(ss, m), sor = L.lap ? forrasSor_(L, 0, a.kulcs, a.ugyfel) : 0;
  const marad = osszes.filter(function (x) { return x.id !== a.id && x.munkatars_id === m.id && x.kulcs === a.kulcs && x.ugyfel === a.ugyfel; });
  const vanMeg = marad.some(function (x) { return x.eredmeny === 'Megvalósult'; });
  alkalomKihat_(L, sor, -(parseFloat(a.es) || 0), a.eredmeny === 'Megvalósult' && !vanMeg ? false : null);
  ss.getSheetByName('Utókövetés').deleteRow(a._sor);
  SpreadsheetApp.flush();
  gyorsTarTorol_(m.id);
  return { ok: true, pipeline: pipeline_(en, m.id, true) };
}

/* ================= elemzés (ügyfélkártya) törlése ================= */

/**
 * Egy elemzés végleges törlése. k: { munkatars_id, sor, kulcs, ugyfel }. Csak admin és vezető.
 * Az „Összes” lapról törli a sort; a munkatárs saját lapján a kézi oszlopok celláit törli és feljebb csúsztatja
 * (a QUERY-s A–V rész magától feljebb csúszik, így minden sor a helyén marad). Törli a tanácsadásait és nyitott értesítéseit is.
 */
function elemzesTorol_(en, k) {
  // Törölhet: az admin, a vezető a csapattagjainál, a munkatárs a saját ügyfeleinél (pipelineJog_ ellenőrzi).
  pipelineJog_(en, k.munkatars_id);
  const m = sorok_('Munkatársak').filter(function (x) { return x.id === k.munkatars_id; })[0];
  if (!m) hiba_('A munkatárs nem található.');
  const ss = SpreadsheetApp.openById(ELEMZES_TABLAZAT_ID), L = elrendezes_(ss, m);
  const ugyfel = String(k.ugyfel || '').trim(), kulcs = String(k.kulcs || '');
  const sor = forrasSor_(L, Math.floor(Number(k.sor)), kulcs, ugyfel);
  if (!sor) hiba_('Ezt az elemzést nem találom a táblázatban. Frissítsd az elemzés összegzőt (↻), és próbáld újra.');
  const forras = L.lap || L.osszes;
  const sorErtek = forras.getRange(sor, 1, 1, Math.max(1, forras.getLastColumn())).getValues()[0];
  if (!L.lap && L.sMunk > -1 && nevNorm_(sorErtek[L.sMunk]) !== nevNorm_(m.nev)) hiba_('Ez a sor nem ehhez a munkatárshoz tartozik.');
  const oSor = L.lap ? osszesSor_(L, kulcs, sorErtek[L.sMunk], ugyfel) : sor;
  if (L.lap) {
    const utolso = L.lap.getLastColumn();
    if (utolso > L.k) L.lap.getRange(sor, L.k + 1, 1, utolso - L.k).deleteCells(SpreadsheetApp.Dimension.ROWS);
  }
  L.osszes.deleteRow(oSor);
  const uto = ss.getSheetByName('Utókövetés');
  if (uto) utoSorok_(ss).filter(function (a) { return a.munkatars_id === m.id && a.kulcs === kulcs && String(a.ugyfel).trim() === ugyfel; })
    .map(function (a) { return a._sor; }).sort(function (a, b) { return b - a; }).forEach(function (s2) { uto.deleteRow(s2); });
  minEllErtesitesTorol_(m.id, kulcs);
  SpreadsheetApp.flush();
  gyorsTarTorol_(m.id);
  return { ok: true, pipeline: pipeline_(en, m.id, true) };
}

/* ================= a Google Űrlap kérdései (lépésenkénti felvétel) ================= */

/** Az „Elemzés összegző” űrlap kérdései sorrendben: { cim, tipus: szoveg|hosszu|valaszt|tobb|datum, valaszok, egyeb, kotelezo, sugo }. 10 percig gyorsítótárazva. */
function urlap_() {
  const cache = CacheService.getScriptCache(), c = cache.get('urlap_v1');
  if (c) return JSON.parse(c);
  const kerdesek = [];
  try {
    const T = FormApp.ItemType;
    FormApp.openById(URLAP_ID).getItems().forEach(function (it) {
      const t = it.getType(), o = { cim: fejNorm_(it.getTitle()), sugo: it.getHelpText() || '', tipus: 'szoveg', valaszok: [], egyeb: false, kotelezo: false };
      let x;
      if (t === T.TEXT) x = it.asTextItem();
      else if (t === T.PARAGRAPH_TEXT) { x = it.asParagraphTextItem(); o.tipus = 'hosszu'; }
      else if (t === T.MULTIPLE_CHOICE) { x = it.asMultipleChoiceItem(); o.tipus = 'valaszt'; o.egyeb = x.hasOtherOption(); }
      else if (t === T.LIST) { x = it.asListItem(); o.tipus = 'valaszt'; }
      else if (t === T.CHECKBOX) { x = it.asCheckboxItem(); o.tipus = 'tobb'; o.egyeb = x.hasOtherOption(); }
      else if (t === T.SCALE) { x = it.asScaleItem(); o.tipus = 'valaszt'; for (let i = x.getLowerBound(); i <= x.getUpperBound(); i++) o.valaszok.push(String(i)); }
      else if (t === T.DATE) { x = it.asDateItem(); o.tipus = 'datum'; }
      else return;
      if (x.getChoices) o.valaszok = x.getChoices().map(function (ch) { return ch.getValue(); });
      o.kotelezo = x.isRequired();
      kerdesek.push(o);
    });
  } catch (e) {
    return { kerdesek: [], hiba: 'Az űrlap nem olvasható: ' + String((e && e.message) || e) };
  }
  const v = { kerdesek: kerdesek };
  cache.put('urlap_v1', JSON.stringify(v), 600);
  return v;
}
/** Egyszer futtasd az Apps Script szerkesztőben, hogy engedélyezd az űrlap olvasását. */
function urlapEngedelyezes() { Logger.log(FormApp.openById(URLAP_ID).getTitle()); }

/* ================= értesítések ================= */

/**
 * A munkatárs közvetlen vezetője: a csapata aktív vezető felhasználói. Ha a csapatnak nincs külön vezetője
 * (pl. a BL saját csapata), vagy a munkatárs maga vezető, akkor az admin(ok).
 */
function kozvetlenVezetok_(m) {
  const felh = sorok_('Felhasználók').filter(function (f) { return f.aktiv !== 'nem'; });
  const vezetoE = felh.filter(function (f) { return f.szerep === 'vezeto'; });
  const sajatVezeto = vezetoE.some(function (f) { return nevNorm_(f.nev) === nevNorm_(m.nev); });
  const csapatVezetok = sajatVezeto ? [] : vezetoE.filter(function (f) { return f.csapat && f.csapat === m.csapat; });
  const lista = csapatVezetok.length ? csapatVezetok : felh.filter(function (f) { return f.szerep === 'admin'; });
  return lista.map(function (f) { return f.email.toLowerCase(); });
}

function minEllErtesites_(en, m, kulcs, ugyfel) {
  const nyitott = sorok_('Értesítések').some(function (e) { return e.tipus === 'minell' && e.munkatars_id === m.id && e.kulcs === String(kulcs) && e.kesz !== 'igen'; });
  if (nyitott) return;
  const cimzettek = kozvetlenVezetok_(m).filter(function (e) { return e !== String(en.email).toLowerCase(); });
  if (!cimzettek.length) return;
  hozzaad_('Értesítések', { id: ujId_(), tipus: 'minell', munkatars_id: m.id, munkatars_nev: m.nev, ugyfel: ugyfel, kulcs: String(kulcs), cimzettek: cimzettek.join(','), letrehozva: most_(), szerzo: en.email, kesz: '', kesz_ido: '', kesz_szerzo: '' });
}

function minEllErtesitesTorol_(mtId, kulcs) {
  sorok_('Értesítések').filter(function (e) { return e.tipus === 'minell' && e.munkatars_id === mtId && e.kulcs === String(kulcs) && e.kesz !== 'igen'; })
    .map(function (e) { return e._sor; }).sort(function (a, b) { return b - a; }).forEach(function (s) { torol_('Értesítések', s); });
}

function sajatErtesitesek_(en) {
  const email = String(en.email).toLowerCase();
  return sorok_('Értesítések').filter(function (e) { return e.kesz !== 'igen' && e.cimzettek.split(',').indexOf(email) > -1; })
    .map(function (e) { return { id: e.id, tipus: e.tipus, munkatars_id: e.munkatars_id, munkatars_nev: e.munkatars_nev, ugyfel: e.ugyfel, letrehozva: e.letrehozva, szerzo: e.szerzo }; });
}

function ertesitesKesz_(en, id) {
  const e = sorok_('Értesítések').filter(function (x) { return x.id === id; })[0];
  if (!e) return { ok: true };
  if (en.szerep !== 'admin' && e.cimzettek.split(',').indexOf(String(en.email).toLowerCase()) < 0) hiba_('Ez nem a te értesítésed.');
  frissit_('Értesítések', e._sor, { kesz: 'igen', kesz_ido: most_(), kesz_szerzo: en.email });
  return { ok: true };
}

/* ================= adatok ================= */

function adatok_(en) {
  const ids = lathatoIdk_(en);
  function tisztit(x) { const o = {}; Object.keys(x).forEach(function (k) { if (k !== '_sor') o[k] = x[k]; }); return o; }
  // A munkatárs a róla írt SZB jegyzeteket nem látja, csak a feladatait.
  const jegyzetek = en.szerep === 'munkatars' ? [] : sorok_('Jegyzetek').filter(function (j) { return ids[j.munkatars_id]; }).map(tisztit);
  // a vezető a saját feladatait is látja (amit neki adtak), a róla szóló SZB jegyzeteket nem
  const sajatFid = en.szerep === 'vezeto' ? sajatId_(en) : '';
  const feladatok = sorok_('Feladatok').filter(function (f) { return ids[f.munkatars_id] || (sajatFid && f.munkatars_id === sajatFid); }).map(tisztit);
  const kell = {}, nevek = {};
  jegyzetek.concat(feladatok).forEach(function (x) { if (x.szerzo) kell[x.szerzo] = true; });
  sorok_('Felhasználók').forEach(function (f) { if (kell[f.email]) nevek[f.email] = f.nev || ''; });
  let sajat = null;
  if (en.szerep === 'vezeto') { const sid = sajatId_(en); sajat = sorok_('Munkatársak').filter(function (x) { return x.id === sid && x.aktiv !== 'nem'; }).map(tisztit)[0] || null; }
  // Csapatépítés: a látható munkatársak és a saját (vezető) prezijei.
  const sajatI = sajat ? sajat.id : '';
  const prezik = sorok_('Prezik').filter(function (x) { return ids[x.munkatars_id] || (sajatI && x.munkatars_id === sajatI); }).map(tisztit);
  const preziIdk = {}; prezik.forEach(function (x) { preziIdk[x.id] = true; });
  const interjuk = sorok_('Interjúk').filter(function (x) { return preziIdk[x.prezi_id]; }).map(tisztit);
  prezik.forEach(function (x) { if (x.szerzo && !nevek[x.szerzo]) kell[x.szerzo] = true; });
  sorok_('Felhasználók').forEach(function (f) { if (kell[f.email]) nevek[f.email] = f.nev || ''; });
  return { en: enAdat_(en), sajat: sajat, munkatarsak: lathatoMunkatarsak_(en).map(tisztit), jegyzetek: jegyzetek, feladatok: feladatok, prezik: prezik, interjuk: interjuk, nevek: nevek, ertesitesek: sajatErtesitesek_(en), ido: most_() };
}

/* ================= csapatépítés: megvalósult prezik ================= */

/** Vezető vagy vezetőjelölt: VJ, VR…, GST, BL pozíció, vagy a „Csapatvezetők” csoport tagja. */
function vezetoPoz_(m) { return /^(VJ|VR\d*|GST|BL)$/i.test(String(m.pozicio || '').trim()) || /vezet/i.test(String(m.csapat || '')); }
/**
 * Prezi rögzítése/módosítása. k: { id?, munkatars_id, datum: 'ÉÉÉÉ-HH-NN', jelolt, telefon, forras, eredmeny: Csatlakozik|Gondolkodik|Nem|'', jegyzet }
 * Aki a munkatársat látja (és a vezető a saját lapjára), csak vezető/vezetőjelölt lapjára.
 */
function preziMent_(en, k) {
  const regi = k.id ? sorok_('Prezik').filter(function (x) { return x.id === k.id; })[0] : null;
  if (k.id && !regi) hiba_('Ez a prezi már nem létezik.');
  const mtId = regi ? regi.munkatars_id : k.munkatars_id;
  pipelineJog_(en, mtId);
  const m = sorok_('Munkatársak').filter(function (x) { return x.id === mtId; })[0];
  if (!m) hiba_('A munkatárs nem található.');
  if (!vezetoPoz_(m)) hiba_('Csapatépítést csak vezető vagy vezetőjelölt lapjára lehet rögzíteni.');
  const datum = String(k.datum || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) hiba_('Add meg a prezi dátumát.');
  const jelolt = String(k.jelolt || '').trim().slice(0, 120);
  if (!jelolt) hiba_('Add meg, kinek tartottad a prezit.');
  const eredmeny = ['Csatlakozik', 'Gondolkodik', 'Nem'].indexOf(k.eredmeny) > -1 ? k.eredmeny : '';
  const JEL = ['Interjú', 'Híd', 'Ajánlás'];
  const jelolesek = (Array.isArray(k.jelolesek) ? k.jelolesek : []).filter(function (x, i, t) { return JEL.indexOf(x) > -1 && t.indexOf(x) === i; });
  const adat = { datum: datum, jelolt: jelolt, telefon: String(k.telefon || '').trim().slice(0, 40), forras: String(k.forras || '').trim().slice(0, 120), eredmeny: eredmeny, jegyzet: String(k.jegyzet || '').trim().slice(0, 2000),
    jelolesek: JEL.filter(function (x) { return jelolesek.indexOf(x) > -1; }).join(', ') };
  if (regi) { adat.modositva = most_(); frissit_('Prezik', regi._sor, adat); return { ok: true, id: regi.id }; }
  const id = ujId_();
  adat.id = id; adat.munkatars_id = mtId; adat.letrehozva = most_(); adat.szerzo = en.email; adat.modositva = '';
  hozzaad_('Prezik', adat);
  return { ok: true, id: id };
}
function preziTorol_(en, id) {
  const x = sorok_('Prezik').filter(function (p) { return p.id === id; })[0];
  if (!x) return { ok: true };
  pipelineJog_(en, x.munkatars_id);
  if (en.szerep === 'munkatars' && x.szerzo !== en.email) hiba_('Csak a saját rögzítésedet törölheted.');
  sorok_('Interjúk').filter(function (i) { return i.prezi_id === id; }).map(function (i) { return i._sor; }).sort(function (a, b) { return b - a; }).forEach(function (s2) { torol_('Interjúk', s2); });
  torol_('Prezik', sorok_('Prezik').filter(function (p) { return p.id === id; })[0]._sor);
  return { ok: true };
}

/** Interjú időpont egy prezihez. k: { prezi_id, datum: 'ÉÉÉÉ-HH-NN', ido: 'ÓÓ:PP' | '', allapot: Tervezett|Megvalósult|Elmaradt, jegyzet } */
function interjuMent_(en, k) {
  const pr = sorok_('Prezik').filter(function (x) { return x.id === k.prezi_id; })[0];
  if (!pr) hiba_('A prezi már nem létezik.');
  pipelineJog_(en, pr.munkatars_id);
  const datum = String(k.datum || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) hiba_('Add meg az interjú dátumát.');
  const ido = /^\d{1,2}:\d{2}$/.test(String(k.ido || '')) ? String(k.ido) : '';
  const allapot = ['Tervezett', 'Megvalósult', 'Elmaradt'].indexOf(k.allapot) > -1 ? k.allapot : 'Tervezett';
  const adat = { datum: datum, ido: ido, allapot: allapot, jegyzet: String(k.jegyzet || '').trim().slice(0, 2000) };
  if (k.id) {
    const r = sorok_('Interjúk').filter(function (x) { return x.id === k.id && x.prezi_id === pr.id; })[0];
    if (!r) hiba_('Ez az interjú már nem létezik.');
    frissit_('Interjúk', r._sor, adat);
    return { ok: true, id: r.id };
  }
  const id = ujId_();
  adat.id = id; adat.prezi_id = pr.id; adat.munkatars_id = pr.munkatars_id; adat.rogzitve = most_(); adat.szerzo = en.email;
  hozzaad_('Interjúk', adat);
  return { ok: true, id: id };
}
function interjuTorol_(en, id) {
  const r = sorok_('Interjúk').filter(function (x) { return x.id === id; })[0];
  if (!r) return { ok: true };
  pipelineJog_(en, r.munkatars_id);
  if (en.szerep === 'munkatars' && r.szerzo !== en.email) hiba_('Csak a saját rögzítésedet törölheted.');
  torol_('Interjúk', r._sor);
  return { ok: true };
}

function jegyzetMent_(en, k) {
  if (en.szerep === 'munkatars') hiba_('SZB jegyzetet csak vezető vagy admin írhat.');
  const szoveg = String(k.szoveg || '').trim();
  if (!szoveg) hiba_('Üres jegyzetet nem lehet menteni.');
  const datum = /^\d{4}-\d{2}-\d{2}$/.test(k.datum || '') ? k.datum : most_().slice(0, 10);
  if (k.id) {
    const j = sorok_('Jegyzetek').filter(function (x) { return x.id === k.id; })[0];
    if (!j) hiba_('A jegyzet már nem létezik.');
    kell_(en, j.munkatars_id);
    if (j.szerzo !== en.email && en.szerep !== 'admin') hiba_('Csak a saját jegyzetedet módosíthatod.');
    frissit_('Jegyzetek', j._sor, { szoveg: szoveg, datum: datum, modositva: most_() });
    return { ok: true, id: k.id };
  }
  kell_(en, k.munkatars_id);
  const id = ujId_();
  hozzaad_('Jegyzetek', { id: id, munkatars_id: k.munkatars_id, datum: datum, szoveg: szoveg, mentve: most_(), szerzo: en.email, modositva: '' });
  return { ok: true, id: id };
}

function jegyzetTorol_(en, id) {
  if (en.szerep === 'munkatars') hiba_('SZB jegyzetet csak vezető vagy admin törölhet.');
  const j = sorok_('Jegyzetek').filter(function (x) { return x.id === id; })[0];
  if (!j) return { ok: true };
  kell_(en, j.munkatars_id);
  if (j.szerzo !== en.email && en.szerep !== 'admin') hiba_('Csak a saját jegyzetedet törölheted.');
  torol_('Jegyzetek', j._sor);
  return { ok: true };
}

function feladatMent_(en, k) {
  const szoveg = String(k.szoveg || '').trim();
  if (!szoveg) hiba_('Írd be a feladatot.');
  kell_(en, k.munkatars_id);
  const id = ujId_();
  hozzaad_('Feladatok', { id: id, munkatars_id: k.munkatars_id, szoveg: szoveg, hatarido: /^\d{4}-\d{2}-\d{2}$/.test(k.hatarido || '') ? k.hatarido : '', kesz: '', letrehozva: most_(), kesz_ido: '', szerzo: en.email });
  return { ok: true, id: id };
}

function feladatAllit_(en, id, kesz) {
  const f = sorok_('Feladatok').filter(function (x) { return x.id === id; })[0];
  if (!f) hiba_('A feladat már nem létezik.');
  if (!(en.szerep === 'vezeto' && f.munkatars_id === sajatId_(en))) kell_(en, f.munkatars_id);   // a vezető a saját feladatát is kipipálhatja
  frissit_('Feladatok', f._sor, { kesz: kesz ? 'igen' : '', kesz_ido: kesz ? most_() : '' });
  return { ok: true };
}

function feladatTorol_(en, id) {
  const f = sorok_('Feladatok').filter(function (x) { return x.id === id; })[0];
  if (!f) return { ok: true };
  kell_(en, f.munkatars_id);
  if (en.szerep === 'munkatars' && f.szerzo !== en.email) hiba_('Ezt a feladatot a vezetőd vette fel, ezért csak ő törölheti.');
  torol_('Feladatok', f._sor);
  return { ok: true };
}

function jelszoCsere_(en, regi, uj) {
  if (!uj || String(uj).length < 8) hiba_('Az új jelszó legalább 8 karakter legyen.');
  if (lenyomat_(regi || '', en.so) !== en.jelszo_hash) hiba_('A jelenlegi jelszó nem jó.');
  const so = ujSo_();
  frissit_('Felhasználók', en._sor, { jelszo_hash: lenyomat_(uj, so), so: so });
  return { ok: true };
}

/* ================= élő eredményjelző ================= */

/**
 * A főoldali eredményjelző élő adatai a „Felber BL - CÉLOK” táblázatból (bármely belépett felhasználónak).
 * A kért negyedéves lap (alapból a legfrissebb) havi blokkjai, 1 percig gyorsítótárazva.
 * A rekordcélokat és a jutalmakat a főoldal továbbra is a titkosított adatfájlból veszi.
 */
function eredmeny_(lap) {
  const cache = CacheService.getScriptCache();
  const lapokKulcs = 'er_lapok';
  let lapok = JSON.parse(cache.get(lapokKulcs) || 'null');
  let ss = null;
  if (!lapok) {
    ss = SpreadsheetApp.openById(CELOK_TABLAZAT_ID);
    lapok = ss.getSheets().map(function (l) { return l.getName(); }).filter(function (n) { return /^\d{4} Q[1-4]$/.test(n); }).sort().reverse();
    cache.put(lapokKulcs, JSON.stringify(lapok), 60);
  }
  if (!lapok.length) hiba_('A táblázatban nincs negyedéves lap.');
  const l = lapok.indexOf(lap) > -1 ? lap : lapok[0];
  const kulcs = 'er_' + l.replace(/\s/g, '_');
  const c = cache.get(kulcs);
  if (c) return JSON.parse(c);
  ss = ss || SpreadsheetApp.openById(CELOK_TABLAZAT_ID);
  const valasz = { lap: l, lapok: lapok, honapok: feldolgoz(ss.getSheetByName(l).getRange('A1:AE120').getDisplayValues()), ido: most_() };
  try { cache.put(kulcs, JSON.stringify(valasz), 60); } catch (e) { /* túl nagy a gyorsítótárhoz */ }
  return valasz;
}

/* ================= telefonparty ================= */

/**
 * Telefonparty: minden munkatársnak (a „Felber BL - CÉLOK” aktuális havi csapatai alapján, a vezetőkkel együtt)
 * van egy sora, amelyben kipipálja, hány ügyfélidőpontot tett be. Mindenki látja és pipálhatja az egészet.
 */
function telefonparty_(en, partyId) {
  const partyk = sorok_('Telefonpartyk').map(function (p) { return { id: p.id, nev: p.nev, datum: p.datum, helyek: Number(p.helyek) || 10, torolhet: tpTorolhet_(en, p) }; })
    .sort(function (a, b) { return a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0; });
  const party = partyk.filter(function (p) { return p.id === partyId; })[0] || partyk[0] || null;
  const emberek = telefonEmberek_();
  const db = {};
  if (party) sorok_('Telefonparty').forEach(function (r) { if (r.party_id === party.id) db[r.kulcs] = { db: Number(r.db) || 0, modositva: r.modositva }; });
  const sorok = emberek.map(function (e) {
    const x = db[e.kulcs] || { db: 0, modositva: '' };
    return { kulcs: e.kulcs, nev: e.nev, csapat: e.csapat, vezeto: e.vezeto, poz: e.poz, db: x.db, modositva: x.modositva, szerk: tpSzerk_(en, e) };
  });
  return { en: enAdat_(en), sajat: nevNorm_(en.nev), letrehozhat: en.szerep !== 'munkatars', partyk: partyk, party: party, sorok: sorok, ido: most_() };
}

/** Bárki bármelyik sort pipálhatja (belépett felhasználó). */
function tpSzerk_(en, e) { return true; }

function telefonpartyPipal_(en, partyId, kulcs, db) {
  const party = sorok_('Telefonpartyk').filter(function (p) { return p.id === partyId; })[0];
  if (!party) hiba_('A telefonparty nem található.');
  const e = telefonEmberek_().filter(function (x) { return x.kulcs === kulcs; })[0];
  if (!e) hiba_('A munkatárs nem található.');
  if (!tpSzerk_(en, e)) hiba_('Ezt a sort nem pipálhatod.');
  const n = Math.max(0, Math.min(Number(party.helyek) || 10, Math.floor(Number(db) || 0)));
  const meglevo = sorok_('Telefonparty').filter(function (r) { return r.party_id === partyId && r.kulcs === kulcs; })[0];
  const adat = { nev: e.nev, csapat: e.csapat, db: String(n), modositva: most_(), szerzo: en.email };
  if (meglevo) frissit_('Telefonparty', meglevo._sor, adat);
  else { adat.party_id = partyId; adat.kulcs = kulcs; hozzaad_('Telefonparty', adat); }
  return { ok: true, db: n };
}

/** Telefonpartyt az admin és a létrehozója törölhet. */
function tpTorolhet_(en, p) { return en.szerep === 'admin' || (!!p.szerzo && String(p.szerzo).toLowerCase() === String(en.email).toLowerCase()); }

/** A telefonparty és minden pipája törlése (alulról felfelé, hogy a sorszámok ne csússzanak el). */
function telefonpartyTorol_(en, partyId) {
  const p = sorok_('Telefonpartyk').filter(function (x) { return x.id === partyId; })[0];
  if (!p) hiba_('A telefonparty már nem létezik.');
  if (!tpTorolhet_(en, p)) hiba_('Ezt a telefonpartyt csak a létrehozója vagy az admin törölheti.');
  const pipak = sorok_('Telefonparty').filter(function (r) { return r.party_id === partyId; }).map(function (r) { return r._sor; }).sort(function (a, b) { return b - a; });
  pipak.forEach(function (s) { torol_('Telefonparty', s); });
  torol_('Telefonpartyk', p._sor);
  return { ok: true, torolt_pipa: pipak.length };
}

function telefonpartyUj_(en, k) {
  if (en.szerep === 'munkatars') hiba_('Új telefonpartyt a vezető vagy az admin indíthat.');
  const datum = /^\d{4}-\d{2}-\d{2}$/.test(k.datum || '') ? k.datum : most_().slice(0, 10);
  const nev = String(k.nev || '').trim().slice(0, 80) || 'Telefonparty';
  const helyek = Math.max(1, Math.min(40, Math.floor(Number(k.helyek) || 10)));
  if (k.id) {
    const p = sorok_('Telefonpartyk').filter(function (x) { return x.id === k.id; })[0];
    if (!p) hiba_('A telefonparty nem található.');
    frissit_('Telefonpartyk', p._sor, { nev: nev, datum: datum, helyek: String(helyek) });
    return { ok: true, id: k.id };
  }
  const id = ujId_();
  hozzaad_('Telefonpartyk', { id: id, nev: nev, datum: datum, helyek: String(helyek), letrehozva: most_(), szerzo: en.email });
  return { ok: true, id: id };
}

/**
 * A telefonparty sorai: a „Felber BL - CÉLOK” legfrissebb negyedéves lapjának aktuális hónapja (ha nincs, az utolsó)
 * csapatonként, a vezetővel kezdve. 10 percig gyorsítótárazva.
 */
function telefonEmberek_() {
  const cache = CacheService.getScriptCache(), c = cache.get('tp_emberek');
  if (c) return JSON.parse(c);
  const ss = SpreadsheetApp.openById(CELOK_TABLAZAT_ID);
  const lapok = ss.getSheets().map(function (l) { return l.getName(); }).filter(function (n) { return /^\d{4} Q[1-4]$/.test(n); }).sort().reverse();
  let lista = [];
  if (lapok.length) {
    const honapok = feldolgoz(ss.getSheetByName(lapok[0]).getRange('A1:AE120').getDisplayValues());
    const nevek = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
    const most = nevek[new Date().getMonth()];
    const h = honapok.filter(function (x) { return String(x.nev).trim().toLowerCase() === most && x.csapatok.length; })[0] ||
      honapok.filter(function (x) { return x.csapatok.length; }).pop();
    const volt = {};
    if (h) h.csapatok.forEach(function (cs) {
      cs.tagok.forEach(function (t) {
        const kulcs = nevNorm_(t.nev);
        if (!kulcs || volt[kulcs]) return;
        volt[kulcs] = true;
        lista.push({ kulcs: kulcs, nev: t.nev, csapat: cs.nev, vezeto: !!t.vezeto, poz: t.poz || '' });
      });
    });
  }
  cache.put('tp_emberek', JSON.stringify(lista), 600);
  return lista;
}

/* ================= admin ================= */

function felhasznalokLista_() {
  return sorok_('Felhasználók').map(function (f) {
    return { email: f.email, nev: f.nev, szerep: f.szerep, munkatars_id: f.munkatars_id, csapat: f.csapat, aktiv: f.aktiv !== 'nem', letrehozva: f.letrehozva };
  });
}

function felhasznaloMent_(k) {
  const email = String(k.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) hiba_('Adj meg érvényes e-mail-címet.');
  const szerep = ['admin', 'vezeto', 'munkatars', 'megfigyelo'].indexOf(k.szerep) > -1 ? k.szerep : 'munkatars';
  if (szerep === 'munkatars' && !k.munkatars_id) hiba_('Válaszd ki, melyik munkatárs lapját látja.');
  if (szerep === 'vezeto' && !k.csapat) hiba_('Add meg a vezető csapatát.');
  const adat = { nev: String(k.nev || '').trim(), szerep: szerep, munkatars_id: k.munkatars_id || '', csapat: k.csapat || '', aktiv: k.aktiv === false ? 'nem' : 'igen' };
  const meglevo = sorok_('Felhasználók').filter(function (x) { return x.email.toLowerCase() === email; })[0];
  let jelszo = null;
  if (!meglevo || k.ujJelszo) {
    jelszo = ujJelszo_();
    adat.so = ujSo_();
    adat.jelszo_hash = lenyomat_(jelszo, adat.so);
  }
  if (meglevo) frissit_('Felhasználók', meglevo._sor, adat);
  else { adat.email = email; adat.letrehozva = most_(); hozzaad_('Felhasználók', adat); }
  if (k.ujJelszo || adat.aktiv === 'nem') munkamenetekTorlese_(email);
  return { ok: true, jelszo: jelszo };
}

function felhasznaloTorol_(en, email) {
  email = String(email || '').toLowerCase();
  if (email === en.email.toLowerCase()) hiba_('Saját magadat nem törölheted.');
  const f = sorok_('Felhasználók').filter(function (x) { return x.email.toLowerCase() === email; })[0];
  if (f) torol_('Felhasználók', f._sor);
  munkamenetekTorlese_(email);
  return { ok: true };
}

function munkamenetekTorlese_(email) {
  const props = PropertiesService.getScriptProperties(), minden = props.getProperties();
  Object.keys(minden).forEach(function (k) {
    if (k.indexOf('m_') !== 0) return;
    try { if (JSON.parse(minden[k]).email === email) props.deleteProperty(k); } catch (e) {}
  });
}

function munkatarsMent_(k) {
  const nev = String(k.nev || '').trim();
  if (!nev) hiba_('Add meg a munkatárs nevét.');
  const adat = { nev: nev, csapat: String(k.csapat || '').trim(), pozicio: String(k.pozicio || '').trim(), sorrend: String(k.sorrend || '500'), aktiv: 'igen' };
  if (k.id) {
    const m = sorok_('Munkatársak').filter(function (x) { return x.id === k.id; })[0];
    if (!m) hiba_('A munkatárs nem található.');
    frissit_('Munkatársak', m._sor, adat);
    return { ok: true, id: k.id };
  }
  adat.id = ujId_();
  hozzaad_('Munkatársak', adat);
  return { ok: true, id: adat.id };
}

/** A munkatársat csak archiválja: a jegyzetei megmaradnak a táblázatban. */
function munkatarsTorol_(id) {
  const m = sorok_('Munkatársak').filter(function (x) { return x.id === id; })[0];
  if (m) frissit_('Munkatársak', m._sor, { aktiv: 'nem' });
  return { ok: true };
}

/* ================= táblázat-kezelés ================= */

let SS_ = null;
/** Egy kérésen belül minden lapot csak egyszer olvasunk (írásnál a lap gyorsítótára törlődik). */
let MEMO_ = {};
function memoTorol_(nev) { delete MEMO_[nev]; if (nev === 'Munkatársak') gyorsTarTorol_(''); }

/*
 * Kérések közötti gyorsítótár (5 perc) a lassú Elemzés összegző olvasásokhoz. A weboldalról mentett változások
 * azonnal törlik; a táblázatba közvetlenül írt változás legkésőbb 5 perc múlva, vagy a ↻ Frissítés gombra látszik.
 * A Google gyorsítótára kulcsonként ~100 KB-ot enged, ezért darabolva tesszük el.
 */
function gyorsTar_(kulcs, fn, friss) {
  const c = CacheService.getScriptCache();
  if (!friss) {
    try {
      const db = Number(c.get(kulcs + ':n') || 0);
      if (db > 0) {
        const kk = []; for (let i = 0; i < db; i++) kk.push(kulcs + ':' + i);
        const t = c.getAll(kk), reszek = kk.map(function (x) { return t[x]; });
        if (reszek.every(function (x) { return typeof x === 'string'; })) return JSON.parse(reszek.join(''));
      }
    } catch (e) { /* olvassuk újra */ }
  }
  const ertek = fn();
  try {
    const sz = JSON.stringify(ertek), DB = 40000, ki = {};
    let n = 0;
    for (let i = 0; i < sz.length; i += DB) ki[kulcs + ':' + (n++)] = sz.slice(i, i + DB);
    if (n <= 20) { ki[kulcs + ':n'] = String(n); c.putAll(ki, 300); }
  } catch (e) { /* túl nagy: nem tesszük el */ }
  return ertek;
}
function gyorsTarTorol_(mtId) {
  const c = CacheService.getScriptCache();
  c.remove('osz_v1:n');
  if (mtId) c.remove('pipe_v1_' + mtId + ':n');
}
function ss_() { return SS_ || (SS_ = SpreadsheetApp.openById(TABLAZAT_ID)); }

function lap_(nev) {
  const ss = ss_();
  let lap = ss.getSheetByName(nev);
  const fej = LAPOK[nev];
  if (!lap) {
    lap = ss.insertSheet(nev);
    lap.getRange(1, 1, 1, fej.length).setValues([fej]).setFontWeight('bold');
    lap.setFrozenRows(1);
    lap.getRange(1, 1, lap.getMaxRows(), fej.length).setNumberFormat('@');
    const elso = ss.getSheetByName('Munkalap1') || ss.getSheetByName('Sheet1');
    if (elso && elso.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(elso);
  }
  return lap;
}

function sorok_(nev) {
  function masol(l) { return l.map(function (o) { return Object.assign({}, o); }); }
  if (MEMO_[nev]) return masol(MEMO_[nev]);
  const lap = lap_(nev), fej = LAPOK[nev], n = lap.getLastRow();
  const l = n < 2 ? [] : lap.getRange(2, 1, n - 1, fej.length).getValues().map(function (r, i) {
    const o = { _sor: i + 2 };
    fej.forEach(function (k, j) { o[k] = r[j] === null || r[j] === undefined ? '' : String(r[j]); });
    return o;
  }).filter(function (o) { return o[fej[0]] !== ''; });
  MEMO_[nev] = l;
  return masol(l);
}

function cella_(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;   // ne legyen belőle képlet
}

function hozzaad_(nev, obj) {
  memoTorol_(nev);
  const lap = lap_(nev), fej = LAPOK[nev];
  const sor = lap.getLastRow() + 1;
  lap.getRange(sor, 1, 1, fej.length).setNumberFormat('@').setValues([fej.map(function (k) { return cella_(obj[k]); })]);
}

function frissit_(nev, sor, valtozas) {
  memoTorol_(nev);
  const lap = lap_(nev), fej = LAPOK[nev];
  const r = lap.getRange(sor, 1, 1, fej.length), ertek = r.getValues()[0];
  fej.forEach(function (k, j) { if (k in valtozas) ertek[j] = cella_(valtozas[k]); });
  r.setNumberFormat('@').setValues([ertek]);
}

function torol_(nev, sor) { memoTorol_(nev); lap_(nev).deleteRow(sor); }

/* ================= segédek ================= */

function zarral_(fn) {
  const zar = LockService.getScriptLock();
  zar.waitLock(15000);
  try { return fn(); } finally { zar.releaseLock(); }
}
function ujId_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 12); }
function most_() { return new Date().toISOString(); }
function hiba_(uzenet, kod) { const e = new Error(uzenet); e.felhasznaloi = true; e.kod = kod; throw e; }
function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

/**
 * Kézi futtatásra (a szerkesztőben a ▶ Futtatás gombbal): létrehozza a lapokat és az admin felhasználót,
 * beállítja az óránkénti csoport-szinkront, és egyszer le is futtatja.
 */
function beallitas() {
  Object.keys(LAPOK).forEach(lap_);
  adminLetrehoz_();
  const van = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'csoportSzinkron'; });
  if (!van) ScriptApp.newTrigger('csoportSzinkron').timeBased().everyHours(1).create();
  Logger.log('Kész: lapok, admin, óránkénti szinkron.');
  csoportSzinkron();
}

/* ================= Feladat-emlékeztető e-mail ================= */

/**
 * Egyszer futtasd a szerkesztőben (▶ Futtatás): engedélyt kér az e-mail küldésére, és beállítja az óránkénti emlékeztetőt.
 */
function emlekeztetoBeallitas() {
  const van = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'feladatEmlekezteto'; });
  if (!van) ScriptApp.newTrigger('feladatEmlekezteto').timeBased().everyHours(1).create();
  Logger.log('Kész: óránkénti feladat-emlékeztető beállítva. Maradék napi e-mail keret: ' + MailApp.getRemainingDailyQuota());
  feladatEmlekezteto();
}

/** Időzített futtatás (óránként). */
function feladatEmlekezteto() {
  Logger.log(JSON.stringify(zarral_(feladatEmlekezteto_)));
}

/**
 * A BL által rögzített (a „Felber” nevű felhasználók – vagy a FELADAT_EMLEKEZTETO_SZERZOK script-tulajdonságban felsorolt e-mailek – által
 * felvett), még nyitott, határidős feladatokról a határidő előtt 2 nappal reggel 8-tól e-mailt küld a munkatársnak.
 * Munkatársanként egy összevont levél az összes esedékes feladattal; feladatonként csak egyszer.
 */
function feladatEmlekezteto_() {
  try { zarral_(bdDuplikaciokMind_); } catch (e) { Logger.log('Duplikáció-ellenőrzés hiba: ' + (e && e.message || e)); }
  const fh = sorok_('Felhasználók').filter(function (u) { return u.aktiv !== 'nem'; });
  const kezi = String(PropertiesService.getScriptProperties().getProperty('FELADAT_EMLEKEZTETO_SZERZOK') || '').split(',').map(emailNorm_).filter(String);
  const szerzok = {};
  if (kezi.length) kezi.forEach(function (e) { szerzok[e] = true; });
  else fh.forEach(function (u) { if (/^felber\b/.test(nevNorm_(u.nev))) szerzok[emailNorm_(u.email)] = true; });
  const mtNev = {}; sorok_('Munkatársak').forEach(function (m) { mtNev[m.id] = m.nev; });
  const most = new Date(), eredmeny = { elkuldve: 0, level: 0, kihagyva: 0 }, cimzettek = {};
  // 1) összegyűjtjük címzettenként az esedékes feladatokat
  sorok_('Feladatok').forEach(function (f) {
    if (f.kesz === 'igen' || f.emlekezteto || !szerzok[emailNorm_(f.szerzo)]) return;
    const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(f.hatarido || '')); if (!d) return;
    const hatarnap = new Date(+d[1], +d[2] - 1, +d[3]), vege = new Date(+d[1], +d[2] - 1, +d[3] + 1);
    const kuldes = new Date(hatarnap.getTime()); kuldes.setDate(kuldes.getDate() - 2); kuldes.setHours(8, 0, 0, 0);
    if (most < kuldes || most >= vege) return;
    // a felhasználó a munkatársi azonosítóval, vagy (pl. vezetőknél) a nevével kapcsolódik a munkatárshoz
    const cimzett = fh.filter(function (u) { return u.munkatars_id === f.munkatars_id && u.email; })[0] ||
      fh.filter(function (u) { return u.email && mtNev[f.munkatars_id] && nevNorm_(u.nev) === nevNorm_(mtNev[f.munkatars_id]); })[0];
    if (!cimzett) { eredmeny.kihagyva++; return; }
    const c = cimzettek[cimzett.email] || (cimzettek[cimzett.email] = { email: cimzett.email, nev: (mtNev[f.munkatars_id] || cimzett.nev || '').split(' ').slice(-1)[0], tetelek: [] });
    c.tetelek.push({ f: f, hatarnap: hatarnap });
  });
  // 2) címzettenként EGY összevont levél, benne az összes esedékes feladattal
  function e(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }); }
  function datum(d) { return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy. MM. dd.'); }
  Object.keys(cimzettek).forEach(function (k) {
    const c = cimzettek[k]; c.tetelek.sort(function (a, b) { return a.hatarnap - b.hatarnap; });
    const egy = c.tetelek.length === 1, elso = datum(c.tetelek[0].hatarnap);
    const lista = c.tetelek.map(function (x) {
      return '<li style="margin:6px 0"><b>' + e(datum(x.hatarnap)) + '</b> – ' + e(x.f.szoveg).replace(/\n/g, '<br>') + '</li>';
    }).join('');
    MailApp.sendEmail({
      to: c.email,
      name: 'Felber BL',
      subject: egy ? 'Emlékeztető: feladat – határidő ' + elso : 'Emlékeztető: ' + c.tetelek.length + ' feladat – határidő ' + elso,
      htmlBody: '<p>Szia ' + e(c.nev) + '!</p><p>Emlékeztetőül: ' + (egy ? 'ez a feladatod közeleg' : 'ezek a feladataid közelednek') + ':</p>' +
        '<ul style="border-left:4px solid #B08326;margin:12px 0;padding:8px 14px 8px 30px;background:#f7f1e3">' + lista + '</ul>' +
        '<p>Ha kész, pipáld ki itt: <a href="https://felbercsapat.hu/szb.html">felbercsapat.hu – Teendők</a></p><p>Felber BL</p>'
    });
    c.tetelek.forEach(function (x) { frissit_('Feladatok', x.f._sor, { emlekezteto: most_() }); eredmeny.elkuldve++; });
    eredmeny.level++;
  });
  return eredmeny;
}

/* ================= Google-csoport szinkron ================= */

/** Időzített futtatás (óránként). */
function csoportSzinkron() {
  Logger.log(JSON.stringify(zarral_(csoportSzinkron_), null, 1));
}

/**
 * A csoport minden olyan tagját, aki még nem felhasználó, felveszi:
 *  - a „Felber BL - CÉLOK” legfrissebb negyedéves lapja alapján csapatvezetőként (a csapatához) vagy munkatársként
 *    (a saját lapjához; ha még nincs munkatársi lapja, létrehozza),
 *  - jelszava a vezetékneve ékezet nélkül, kisbetűvel, egybeírva (Szekér Szilvia → szeker).
 * A meglévő felhasználókhoz nem nyúl. Akit a szinkron vett fel, és kikerül a csoportból, azt letiltja
 * (ha visszakerül, újra engedélyezi). Akit nem tud a táblázatbeli névhez párosítani, azt kihagyja és jelzi.
 */
function csoportSzinkron_() {
  const props = PropertiesService.getScriptProperties();
  const jelentes = { ido: most_(), felvett: [], letiltott: [], visszaengedett: [], kimaradt: [], hiba: '' };
  let tagok;
  try {
    tagok = GroupsApp.getGroupByEmail(CSOPORT_EMAIL).getUsers().map(function (u) { return String(u.getEmail() || '').trim().toLowerCase(); }).filter(String);
  } catch (e) {
    jelentes.hiba = 'A csoport nem olvasható: ' + (e && e.message || e);
    props.setProperty('szinkron_utolso', JSON.stringify(jelentes));
    return jelentes;
  }
  const emberek = struktura_();
  const felh = {};
  sorok_('Felhasználók').forEach(function (f) { felh[f.email.toLowerCase()] = f; });
  const sajat = JSON.parse(props.getProperty('szinkron_emailek') || '[]');
  const tagE = {};
  tagok.forEach(function (e) { tagE[e] = true; });

  tagok.forEach(function (email) {
    const f = felh[email];
    if (f) {
      if (f.aktiv === 'nem' && sajat.indexOf(email) > -1) { frissit_('Felhasználók', f._sor, { aktiv: 'igen' }); jelentes.visszaengedett.push(email); }
      return;
    }
    const ember = parosit_(email, emberek);
    if (!ember) { jelentes.kimaradt.push(email); return; }
    const adat = { email: email, nev: ember.nev, szerep: ember.vezeto ? 'vezeto' : 'munkatars', munkatars_id: '', csapat: ember.csapat, aktiv: 'igen', letrehozva: most_() };
    if (!ember.vezeto) adat.munkatars_id = munkatarsLap_(ember);
    const jelszo = vezeteknevJelszo_(ember.nev);
    adat.so = ujSo_();
    adat.jelszo_hash = lenyomat_(jelszo, adat.so);
    hozzaad_('Felhasználók', adat);
    if (sajat.indexOf(email) < 0) sajat.push(email);
    jelentes.felvett.push(email + ' → ' + ember.nev + ' (' + (ember.vezeto ? 'vezető' : 'munkatárs') + ', ' + ember.csapat + ', jelszó: ' + jelszo + ')');
  });

  sorok_('Felhasználók').forEach(function (f) {
    const e = f.email.toLowerCase();
    if (sajat.indexOf(e) > -1 && !tagE[e] && f.aktiv !== 'nem') {
      frissit_('Felhasználók', f._sor, { aktiv: 'nem' }); munkamenetekTorlese_(e); jelentes.letiltott.push(e);
    }
  });
  props.setProperty('szinkron_emailek', JSON.stringify(sajat));
  props.setProperty('szinkron_utolso', JSON.stringify(jelentes));
  return jelentes;
}

/** A munkatárs SZB-lapja (név szerint); ha nincs, létrehozza a csapatával. */
function munkatarsLap_(ember) {
  const n = nevNorm_(ember.nev);
  const m = sorok_('Munkatársak').filter(function (x) { return x.aktiv !== 'nem' && nevNorm_(x.nev) === n; })[0];
  if (m) return m.id;
  return munkatarsMent_({ nev: ember.nev, csapat: ember.csapat, pozicio: ember.poz || '' }).id;
}

/** A „Felber BL - CÉLOK” legfrissebb „ÉÉÉÉ Qn” lapjáról: [{ nev, csapat, vezeto, poz }] (a negyedév összes hónapjából). */
function struktura_() {
  const ss = SpreadsheetApp.openById(CELOK_TABLAZAT_ID);
  const lapok = ss.getSheets().map(function (l) { return l.getName(); }).filter(function (n) { return /^\d{4} Q[1-4]$/.test(n); }).sort().reverse();
  if (!lapok.length) return [];
  const honapok = feldolgoz(ss.getSheetByName(lapok[0]).getRange('A1:AE120').getDisplayValues());
  const o = {};
  honapok.forEach(function (h) {
    h.csapatok.forEach(function (cs) {
      cs.tagok.forEach(function (t) { o[nevNorm_(t.nev)] = { nev: t.nev, csapat: cs.nev, vezeto: !!t.vezeto, poz: t.poz }; });
    });
  });
  return Object.keys(o).map(function (k) { return o[k]; });
}

function ekezetNelkul_(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function nevNorm_(nev) { return nevSzavak_(nev).join(' '); }
/** „Dr. Horváth-Varga Péter” → ['horvathvarga', 'peter'] */
function nevSzavak_(nev) {
  return String(nev || '').trim().replace(/\s*-\s*/g, '-').split(/\s+/).filter(function (w) { return w && !/\.$/.test(w); })
    .map(function (w) { return ekezetNelkul_(w).replace(/[^a-z0-9]/g, ''); }).filter(String);
}
/** „Szekér Szilvia” → „szeker” */
function vezeteknevJelszo_(nev) { return nevSzavak_(nev)[0] || ''; }

/**
 * E-mail-cím → ember a táblázatból. Pl. szeker.szilvy.ovb@ → Szekér Szilvia, m.andrea.ovb@ → Molnár Andrea,
 * horvathvarga.peter@ / horvath.varga.peter@ → Horváth-Varga Péter. Ha nem egyértelmű, null.
 */
function parosit_(email, emberek) {
  const resz = ekezetNelkul_(email.split('@')[0]).split(/[._+\-]+/).filter(function (t) { return t && t !== 'ovb' && !/^\d+$/.test(t); });
  if (!resz.length) return null;
  function hasonlo(a, b) { return a === b || (a.length >= 4 && b.length >= 4 && a.slice(0, 4) === b.slice(0, 4)); }
  function pont(ember) {
    const sz = nevSzavak_(ember.nev);
    if (!sz.length) return 0;
    const vez = sz[0], ker = sz.slice(1);
    let legjobb = 0;
    [resz, resz.slice().reverse()].forEach(function (r) {
      for (let k = 1; k <= Math.min(2, r.length); k++) {
        const e0 = r.slice(0, k).join(''), tobbi = r.slice(k);
        const kerOk = tobbi.some(function (t) { return ker.some(function (g) { return hasonlo(t, g); }); });
        if (e0 === vez || (e0.length >= 4 && vez.indexOf(e0) === 0)) legjobb = Math.max(legjobb, kerOk ? 3 : 1);
        else if (e0.length === 1 && vez[0] === e0 && kerOk) legjobb = Math.max(legjobb, 2);
      }
    });
    return legjobb;
  }
  const p = emberek.map(function (e) { return { e: e, p: pont(e) }; }).filter(function (x) { return x.p > 0; })
    .sort(function (a, b) { return b.p - a.p; });
  if (!p.length || (p[1] && p[1].p === p[0].p)) return null;
  return p[0].e;
}

/* ================= „Felber BL - CÉLOK” feldolgozó (az apps-script/Code.gs-ből) ================= */

function feldolgoz(ertekek) {
  const honapok = [];
  let oszl = null, honap = null, csapat = null;

  for (let i = 0; i < ertekek.length; i++) {
    const sor = ertekek[i] || [];
    const c = sor.map(szoveg_);
    const fejIdx = c.indexOf('Ügyfélidőpontok');
    if (fejIdx > -1) { oszl = oszlopok_(c, fejIdx); honap = null; csapat = null; continue; }
    if (!oszl) continue;

    const a = c[0] || '', b = c[1] || '', nev = c[2] || '';
    if (!honap) {
      const m = /^Felber BL\s*[-–]\s*(.+)$/i.exec(a);
      if (m) {
        honap = { nev: m[1].trim(), osszes: szamok_(sor, oszl), rekordCimke: oszl.rekord ? oszl.rekord.cimke : null, csapatok: [] };
        honapok.push(honap);
      }
      continue;
    }
    if (/össz/i.test(a)) { oszl = null; honap = null; csapat = null; continue; }
    if (!a && !nev) { csapat = null; continue; }
    if (/csapat$/i.test(a) && !nev) {
      csapat = { nev: a, osszes: szamok_(sor, oszl), tagok: [] };
      honap.csapatok.push(csapat);
      continue;
    }
    if (!csapat) continue;

    let tag;
    if (nev) {
      tag = { nev: nev, poz: a, szint: b, vezeto: false };
    } else {
      const v = /^(\S{1,5})\s+(.+)$/.exec(a);
      tag = v ? { nev: v[2].trim(), poz: v[1], szint: '', vezeto: true } : { nev: a, poz: '', szint: '', vezeto: true };
    }
    const sz = szamok_(sor, oszl);
    for (const k in sz) tag[k] = sz[k];
    csapat.tagok.push(tag);
  }
  return honapok;
}

function oszlopok_(c, fejIdx) {
  function utana(cimke, honnan) {
    for (let i = honnan; i < c.length; i++) if (c[i] === cimke) return i;
    return -1;
  }
  function tartomany(tol, ig) { const t = []; for (let i = tol; i <= ig; i++) t.push(i); return t; }

  const o = {};
  const ucel = utana('Cél', fejIdx + 1);
  o.ugyfel = { hetek: tartomany(fejIdx, ucel - 2), ossz: ucel - 1, cel: ucel };

  const eIdx = utana('Egység', ucel + 1);
  if (eIdx > -1) {
    const teljes = utana('Teljes', eIdx + 1), vall = utana('Vállalás', eIdx + 1);
    o.egyseg = { hetek: tartomany(eIdx, teljes - 1), ossz: teljes, vallalas: vall, cel: utana('Cél', vall + 1) };
  }
  const pIdx = utana('Prezi', fejIdx + 1);
  if (pIdx > -1) {
    const pcel = utana('Cél', pIdx + 1);
    o.prezi = { hetek: tartomany(pIdx, pcel - 2), ossz: pcel - 1, cel: pcel };
  }
  let rIdx = -1, eddig = -1;
  c.forEach(function (s, i) {
    if (rIdx < 0 && /^Rekordcél\b/i.test(s) && !/%/.test(s)) rIdx = i;
    if (eddig < 0 && /^Eddig/i.test(s)) eddig = i;
  });
  if (rIdx > -1 && eddig > -1) o.rekord = { cel: rIdx, eddig: eddig, cimke: c[rIdx] };
  return o;
}

function szamok_(sor, o) {
  function n(i) { return i > -1 ? szam_(sor[i]) : null; }
  const r = {
    ugyfel: { hetek: o.ugyfel.hetek.map(n), ossz: n(o.ugyfel.ossz), cel: n(o.ugyfel.cel) }
  };
  if (o.egyseg) r.egyseg = { hetek: o.egyseg.hetek.map(n), ossz: n(o.egyseg.ossz), vallalas: n(o.egyseg.vallalas), cel: n(o.egyseg.cel) };
  if (o.prezi) r.prezi = { hetek: o.prezi.hetek.map(n), ossz: n(o.prezi.ossz), cel: n(o.prezi.cel) };
  if (o.rekord) r.rekord = { cel: n(o.rekord.cel), eddig: n(o.rekord.eddig) };
  return r;
}

function szoveg_(v) {
  return v === null || v === undefined ? '' : String(v).replace(/ /g, ' ').trim();
}

function szam_(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const s = szoveg_(v).replace(/[\s ]/g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}


if (typeof module !== 'undefined') module.exports = { parosit_: parosit_, vezeteknevJelszo_: vezeteknevJelszo_, nevNorm_: nevNorm_ };


/* ================= Vezetőjelöltek (csak admin) =================
 * A Kontroll SZB táblázat „Vezetőjelöltek” lapján személyenként egy sor; a „csoportok” oszlop JSON:
 *   [{ cim: 'Mérés indításhoz', tetelek: [{ tema, l: true|false, v: true|false, mj: '' } | { tema, alcim: true } | { tema, szoveg: true }] }, …]
 *   l = leoktattam, v = vizsgázott, mj = megjegyzés; alcim pl. „2. modul”; szoveg = szabad megjegyzéssor.
 * (Az adatok 2026 decemberében a „G.O.B.L.A.” táblázatból kerültek ide; azt az oldal már nem használja.)
 */
const VJ_SABLON = [
  { cim: 'Mérés indításhoz', tetelek: ['#1. modul', 'MT ajánláskérés', 'Toborzási technikák', 'Bemutatkozó szöveg', 'Híd', 'Prezi hívás', 'Próbaelemzés felügyelet',
    '#2. modul', 'Bemutató igényfelmérés', '1. szb', '2. szb', '3. szb', '5. szb', '6. szb / lezáró szb / vizsgafelkészítés', 'Kontroll szb', 'Prezi tartás', 'MEP'] },
  { cim: 'Előléptetéshez', tetelek: ['Regisztráció', 'Szülő elemzés', 'Minőség ellenőrzés hívás', 'Interjú', 'Vizsga utáni szb', 'Karrier szb'] },
  { cim: 'Vezetőként', tetelek: ['Kiégés kezelése', 'Oktatások feladása MT-nek', 'Célalkotás', 'Haladó munkatársak kezelése', 'Vezetői rendszer alkotás', 'Kampányok generálása', 'Fi-Üf.', 'Asszisztencia kiépítése'] }
];
function vjSablon_() {
  return VJ_SABLON.map(function (c) { return { cim: c.cim, tetelek: c.tetelek.map(function (t) { return t.charAt(0) === '#' ? { tema: t.slice(1), alcim: true } : { tema: t, l: false, v: false, mj: '' }; }) }; });
}
function vjCsoportok_(sor) { try { const c = JSON.parse(sor.csoportok || '[]'); return Array.isArray(c) ? c : []; } catch (e) { return []; } }

/** Az összes vezetőjelölt (a főoldali áttekintőhöz), és akiket még fel lehet venni. */
function vjOsszes_() {
  const mt = sorok_('Munkatársak'), aktiv = mt.filter(function (m) { return m.aktiv !== 'nem'; });
  const nev = {}; mt.forEach(function (m) { nev[m.id] = m.nev; });
  const sorok = sorok_('Vezetőjelöltek').sort(function (a, b) { return (+a.sorrend || 0) - (+b.sorrend || 0); });
  const bent = {};
  const emberek = sorok.map(function (s) { bent[s.munkatars_id] = true; return { munkatars_id: s.munkatars_id, nev: nev[s.munkatars_id] || s.nev, szint: s.szint, csoportok: vjCsoportok_(s) }; });
  return {
    jog: true, emberek: emberek, alkalmak: vjAlkalmak_(),
    felveheto: aktiv.filter(function (m) { return !bent[m.id]; }).map(function (m) { return { id: m.id, nev: m.nev, pozicio: m.pozicio, csapat: m.csapat }; })
  };
}

function vjSor_(mtId) {
  const s = sorok_('Vezetőjelöltek').filter(function (x) { return x.munkatars_id === String(mtId || ''); })[0];
  if (!s) hiba_('Ez a vezetőjelölt már nincs a listában. Frissítsd az oldalt (↻).', 'elavult');
  return s;
}
function vjMent_(en, s, csoportok, tobb) {
  frissit_('Vezetőjelöltek', s._sor, Object.assign({ csoportok: JSON.stringify(csoportok), modositva: most_(), szerzo: en.email }, tobb || {}));
}
/** A tétel ellenőrzése: a megadott helyen tényleg ez a téma áll-e (ha közben más módosított, ne írjunk rossz helyre). */
function vjTetel_(csoportok, k) {
  const c = csoportok[Number(k.cs)], t = c && c.tetelek[Number(k.i)];
  if (!t || String(t.tema).trim() !== String(k.tema || '').trim()) hiba_('A lista közben megváltozott. Frissítsd az oldalt (↻), és próbáld újra.', 'elavult');
  return t;
}

/** Pipa vagy megjegyzés. k: { munkatars_id, cs, i, tema, mezo: 'l'|'v'|'m'|'lv', ertek | l, v } */
function vjAllit_(en, k) {
  const s = vjSor_(k.munkatars_id), cs = vjCsoportok_(s), t = vjTetel_(cs, k);
  if (t.alcim || t.szoveg) hiba_('Ez a sor nem pipálható.');
  if (k.mezo === 'lv') { t.l = !!k.l; t.v = !!k.v; }
  else if (k.mezo === 'l' || k.mezo === 'v') t[k.mezo] = !!k.ertek;
  else if (k.mezo === 'm') t.mj = String(k.ertek || '').trim().slice(0, 500);
  else hiba_('Hibás mező.');
  vjMent_(en, s, cs);
  return { ok: true };
}

/** Új vezetőjelölt az alap témalistával. */
function vjUj_(en, mtId, szint) {
  const m = sorok_('Munkatársak').filter(function (x) { return x.id === String(mtId || ''); })[0];
  if (!m) hiba_('Nincs ilyen munkatárs.');
  const l = sorok_('Vezetőjelöltek');
  if (l.some(function (x) { return x.munkatars_id === m.id; })) hiba_(m.nev + ' már a vezetőjelöltek között van.');
  const sorrend = l.reduce(function (a, x) { return Math.max(a, +x.sorrend || 0); }, 0) + 1;
  hozzaad_('Vezetőjelöltek', { munkatars_id: m.id, nev: m.nev, szint: String(szint || '').trim().slice(0, 20), csoportok: JSON.stringify(vjSablon_()), sorrend: sorrend, letrehozva: most_(), modositva: '', szerzo: en.email });
  return { ok: true, nev: m.nev };
}

/* ---------- Vezetőjelölti alkalmak (tréningek): mi volt, kritika, feladott anyagok ---------- */
function vjAlkalmak_() {
  return sorok_('Vezetőjelölti alkalmak').map(function (s) {
    let r = []; try { r = JSON.parse(s.resztvevok || '[]'); } catch (e) {}
    return { id: s.id, datum: s.datum, cim: s.cim, resztvevok: Array.isArray(r) ? r : [], tortent: s.tortent, kritika: s.kritika, anyagok: s.anyagok, hatarido: s.hatarido, megjegyzes: s.megjegyzes, modositva: s.modositva || s.letrehozva };
  }).sort(function (a, b) { return String(b.datum).localeCompare(String(a.datum)); });
}
/** k: { alkalom: { id?, datum, cim, resztvevok:[munkatars_id], tortent, kritika, anyagok, hatarido, megjegyzes } } vagy { torolId } */
function vjAlkalom_(en, k) {
  const lap = 'Vezetőjelölti alkalmak';
  if (k.torolId) {
    const t = sorok_(lap).filter(function (x) { return x.id === String(k.torolId); })[0];
    if (t) torol_(lap, t._sor);
    return { ok: true };
  }
  const a = k.alkalom || {}, sz = function (v, n) { return String(v || '').trim().slice(0, n); };
  const datum = sz(a.datum, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) hiba_('Add meg az alkalom dátumát.');
  const hat = sz(a.hatarido, 10);
  if (hat && !/^\d{4}-\d{2}-\d{2}$/.test(hat)) hiba_('Hibás határidő.');
  const vjk = {}; sorok_('Vezetőjelöltek').forEach(function (x) { vjk[x.munkatars_id] = true; });
  const r = (Array.isArray(a.resztvevok) ? a.resztvevok : []).map(String).filter(function (id, i, l) { return vjk[id] && l.indexOf(id) === i; });
  const adat = { datum: datum, cim: sz(a.cim, 150), resztvevok: JSON.stringify(r), tortent: sz(a.tortent, 5000), kritika: sz(a.kritika, 5000), anyagok: sz(a.anyagok, 5000), hatarido: hat, megjegyzes: sz(a.megjegyzes, 3000), szerzo: en.email };
  if (!adat.cim && !adat.tortent) hiba_('Adj meg legalább egy témát vagy azt, hogy mi volt a tréningen.');
  if (a.id) {
    const s = sorok_(lap).filter(function (x) { return x.id === String(a.id); })[0];
    if (!s) hiba_('Ez az alkalom közben törlődött. Frissítsd az oldalt (↻).', 'elavult');
    adat.modositva = most_();
    frissit_(lap, s._sor, adat);
    return { ok: true, id: s.id };
  }
  adat.id = ujId_(); adat.letrehozva = most_(); adat.modositva = '';
  hozzaad_(lap, adat);
  return { ok: true, id: adat.id };
}

/** Módosítás: k: { munkatars_id, szint? , ujTema?: { cs, tema, alcim? }, torolTema?: { cs, i, tema }, torol?: true } */
function vjMod_(en, k) {
  const s = vjSor_(k.munkatars_id);
  if (k.torol) { torol_('Vezetőjelöltek', s._sor); return { ok: true }; }
  const cs = vjCsoportok_(s), tobb = {};
  if (k.szint !== undefined) tobb.szint = String(k.szint || '').trim().slice(0, 20);
  if (k.ujTema) {
    const c = cs[Number(k.ujTema.cs)], tema = String(k.ujTema.tema || '').trim().slice(0, 120);
    if (!c) hiba_('Hibás csoport.');
    if (!tema) hiba_('Add meg a téma nevét.');
    c.tetelek.push(k.ujTema.alcim ? { tema: tema, alcim: true } : { tema: tema, l: false, v: false, mj: '' });
  }
  if (k.torolTema) {
    vjTetel_(cs, k.torolTema);
    cs[Number(k.torolTema.cs)].tetelek.splice(Number(k.torolTema.i), 1);
  }
  vjMent_(en, s, cs, tobb);
  return { ok: true };
}

/* ================= Brigádok és vizsgáztatás (admin + vezetők) =================
 * Brigádok: vezetőjelölti csoportok (tagok: munkatárs-azonosítók vesszővel).
 * Vizsgák: személyenként egy sor; a „pontok” JSON: [{ t: téma, p: 1–5 vagy '', m: megjegyzés }].
 * Az admin mindent lát és szerkeszt; a vezető a saját csapata tagjait (lathatoIdk_); a megtekintő csak olvas.
 */
function vizsgaJog_(en) { if (['admin', 'vezeto', 'megfigyelo'].indexOf(en.szerep) < 0) hiba_('Ehhez nincs jogosultságod.'); }
function tagLista_(s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }

function vizsgak_(en) {
  vizsgaJog_(en);
  const ids = lathatoIdk_(en), mind = latMindent_(en);
  const brigadok = sorok_('Brigádok').filter(function (b) { return b.aktiv !== 'nem'; }).map(function (b) {
    const t = tagLista_(b.tagok), lat = mind ? t : t.filter(function (id) { return ids[id]; });
    return { id: b.id, nev: b.nev, tagok: lat, rejtett: t.length - lat.length, megjegyzes: b.megjegyzes, szerzo: b.szerzo, letrehozva: b.letrehozva };
  }).filter(function (b) { return mind || b.tagok.length; });
  const vizsgak = sorok_('Vizsgák').filter(function (v) { return mind || ids[v.munkatars_id]; }).map(function (v) {
    let p = []; try { p = JSON.parse(v.pontok || '[]'); } catch (e) {}
    return { id: v.id, munkatars_id: v.munkatars_id, brigad_id: v.brigad_id, datum: v.datum, cim: v.cim, pontok: p, osszegzes: v.osszegzes, rogzitve: v.rogzitve, szerzo: v.szerzo };
  });
  const nevek = {};
  sorok_('Felhasználók').forEach(function (f) { nevek[f.email] = f.nev || ''; });
  const szerzok = {};
  brigadok.concat(vizsgak).forEach(function (x) { if (x.szerzo) szerzok[x.szerzo] = nevek[x.szerzo] || ''; });
  return { brigadok: brigadok, vizsgak: vizsgak, temak: vizsgaTemak_(), nevek: szerzok };
}

/** Témajavaslatok a vezetőjelölti alap témalistából. */
function vizsgaTemak_() {
  return vjSablon_().map(function (c) {
    const l = []; let al = '';
    c.tetelek.forEach(function (t) { if (t.alcim) al = t.tema; else l.push({ t: t.tema, al: al }); });
    return { cim: c.cim, temak: l };
  });
}

function brigadMent_(en, k) {
  vizsgaJog_(en);
  if (en.szerep === 'megfigyelo') hiba_('Csak megtekintési jogod van.');
  const ids = lathatoIdk_(en), mind = latMindent_(en);
  const nev = String(k.nev || '').trim().slice(0, 100);
  if (!nev) hiba_('Add meg a brigád nevét.');
  const kert = (Array.isArray(k.tagok) ? k.tagok : []).map(String).filter(function (x, i, t) { return x && t.indexOf(x) === i; });
  if (kert.some(function (id) { return !mind && !ids[id]; })) hiba_('Csak a saját csapatod tagjait teheted brigádba.');
  const ervenyes = {}; sorok_('Munkatársak').forEach(function (m) { ervenyes[m.id] = true; });
  const regi = k.id ? sorok_('Brigádok').filter(function (b) { return b.id === k.id; })[0] : null;
  if (k.id && !regi) hiba_('Ez a brigád már nem létezik.');
  // a vezető által nem látott tagok megmaradnak
  const megmarad = regi && !mind ? tagLista_(regi.tagok).filter(function (id) { return !ids[id]; }) : [];
  const tagok = megmarad.concat(kert.filter(function (id) { return ervenyes[id]; }));
  if (!tagok.length) hiba_('Válassz legalább egy tagot.');
  const adat = { nev: nev, tagok: tagok.join(','), megjegyzes: String(k.megjegyzes || '').trim().slice(0, 2000) };
  if (regi) { adat.modositva = most_(); frissit_('Brigádok', regi._sor, adat); return { ok: true, id: regi.id }; }
  adat.id = ujId_(); adat.aktiv = 'igen'; adat.letrehozva = most_(); adat.szerzo = en.email; adat.modositva = '';
  hozzaad_('Brigádok', adat);
  return { ok: true, id: adat.id };
}

function brigadTorol_(en, id) {
  vizsgaJog_(en);
  const b = sorok_('Brigádok').filter(function (x) { return x.id === id; })[0];
  if (!b) return { ok: true };
  if (en.szerep !== 'admin' && b.szerzo !== en.email) hiba_('Csak a saját brigádodat törölheted.');
  torol_('Brigádok', b._sor);   // a vizsgák megmaradnak
  return { ok: true };
}

/**
 * Vizsga mentése egy vagy több résztvevőre. k: { datum, cim, brigad_id, lista: [{ id?, munkatars_id, pontok: [{t,p,m}], osszegzes }] }
 */
function vizsgaMent_(en, k) {
  vizsgaJog_(en);
  if (en.szerep === 'megfigyelo') hiba_('Csak megtekintési jogod van.');
  const datum = String(k.datum || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) hiba_('Add meg a vizsga dátumát.');
  const cim = String(k.cim || '').trim().slice(0, 100);
  if (!cim) hiba_('Add meg, milyen vizsga volt (pl. 1. modul vizsga).');
  const lista = Array.isArray(k.lista) ? k.lista : [];
  if (!lista.length) hiba_('Válassz legalább egy vizsgázót.');
  const ids = lathatoIdk_(en), mind = latMindent_(en), letezo = sorok_('Vizsgák');
  const brigad = String(k.brigad_id || '');
  const mentett = [];
  lista.forEach(function (x) {
    const mtId = String(x.munkatars_id || '');
    if (!mind && !ids[mtId]) hiba_('Ehhez a munkatárshoz nincs hozzáférésed.');
    const pontok = (Array.isArray(x.pontok) ? x.pontok : []).map(function (p) {
      const n = Number(p.p);
      return { t: String(p.t || '').trim().slice(0, 80), p: n >= 1 && n <= 5 ? Math.round(n) : '', m: String(p.m || '').trim().slice(0, 500) };
    }).filter(function (p) { return p.t; }).slice(0, 30);
    const adat = { munkatars_id: mtId, brigad_id: brigad, datum: datum, cim: cim, pontok: JSON.stringify(pontok), osszegzes: String(x.osszegzes || '').trim().slice(0, 3000) };
    const regi = x.id ? letezo.filter(function (v) { return v.id === x.id; })[0] : null;
    if (x.id && !regi) hiba_('Egy vizsga közben törlődött. Frissíts.');
    if (regi) {
      if (!mind && !ids[regi.munkatars_id]) hiba_('Ehhez a munkatárshoz nincs hozzáférésed.');
      adat.modositva = most_(); frissit_('Vizsgák', regi._sor, adat); mentett.push(regi.id);
    } else {
      adat.id = ujId_(); adat.rogzitve = most_(); adat.szerzo = en.email; adat.modositva = '';
      hozzaad_('Vizsgák', adat); mentett.push(adat.id);
    }
  });
  return { ok: true, idk: mentett };
}

function vizsgaTorol_(en, id) {
  vizsgaJog_(en);
  if (en.szerep === 'megfigyelo') hiba_('Csak megtekintési jogod van.');
  const v = sorok_('Vizsgák').filter(function (x) { return x.id === id; })[0];
  if (!v) return { ok: true };
  if (en.szerep !== 'admin' && (!lathatoIdk_(en)[v.munkatars_id] || v.szerzo !== en.email)) hiba_('Csak a saját rögzítésedet törölheted.');
  torol_('Vizsgák', v._sor);
  return { ok: true };
}
