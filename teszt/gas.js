// Google Apps Script szimuláció a Code.gs Node-os teszteléséhez
const vm = require('vm'), fs = require('fs'), crypto = require('crypto');
module.exports = function (codePath, csere) {
  let src = fs.readFileSync(codePath, 'utf8');
  for (const [a, b] of csere) src = src.replace(a, b);
  const sheets = {}, props = {}, cache = {};
  function Sheet(name) { this.name = name; this.d = []; this.maxRows = 1000; }
  Sheet.prototype.getName = function () { return this.name; };
  Sheet.prototype.getLastRow = function () { let n = this.d.length; while (n && !(this.d[n - 1] || []).some(v => v !== '' && v != null)) n--; return n; };
  Sheet.prototype.getMaxRows = function () { return this.maxRows; };
  Sheet.prototype.setFrozenRows = function () {};
  Sheet.prototype.deleteRow = function (r) { this.d.splice(r - 1, 1); };
  Sheet.prototype.getRange = function (r, c, nr, nc) { const sh = this; return {
    setValues(v) { v.forEach((row, i) => { sh.d[r - 1 + i] = sh.d[r - 1 + i] || []; row.forEach((x, j) => { if (typeof x === 'string' && /^=/.test(x)) throw new Error('KÉPLET került a táblázatba: ' + x); sh.d[r - 1 + i][c - 1 + j] = typeof x === 'string' && x[0] === "'" ? x.slice(1) : x; }); }); return this; },
    getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(((sh.d[r - 1 + i] || [])[c - 1 + j]) ?? ''); o.push(row); } return o; },
    setFontWeight() { return this; }, setNumberFormat() { return this; } }; };
  const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = new Sheet(n)), getSheets: () => Object.values(sheets), deleteSheet: s => delete sheets[s.name] };
  const ctx = {
    SpreadsheetApp: { openById: () => ss },
    Utilities: { DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (a, s) => Array.from(crypto.createHash('sha256').update(String(s), 'utf8').digest()).map(b => b > 127 ? b - 256 : b),
      base64Encode: b => Buffer.from(typeof b === 'string' ? b : b.map(x => (x + 256) % 256)).toString('base64'),
      getUuid: () => crypto.randomUUID(), sleep: () => {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; }, getProperties: () => ({ ...props }) }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; }, getAll: ks => { const o = {}; ks.forEach(k => { if (k in cache) o[k] = cache[k]; }); return o; }, putAll: (o) => { Object.assign(cache, o); } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ text: s, setMimeType() { return this; } }) },
    Logger: { log() {} }, JSON, Date, Math, String, Number, Object, Array, Error
  };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return { cache, post: body => JSON.parse(ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).text), sheets, props, ctx };
};
