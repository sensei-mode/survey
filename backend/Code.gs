/**
 * Conversation Check-in — anonymous survey backend.
 *
 * Lives inside a Google Sheet (Extensions → Apps Script). Each respondent gets one row,
 * keyed by a random id generated in their browser, and the row is upserted as they progress
 * (status "partial") until they submit (status "complete"). No IP, name or email is stored.
 *
 * Setup: run setup() once, then Deploy → New deployment → Web app
 *        (Execute as: Me, Who has access: Anyone). See README.md.
 */

const SHEET_NAME = 'responses';
const BASE_COLS = ['id', 'status', 'last_step', 'started_at', 'updated_at', 'duration_sec', 'device', 'version', 'answers_json'];

function setup() {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('ADMIN_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    props.setProperty('ADMIN_KEY', key);
  }
  sheet_();
  Logger.log('Dashboard key (keep it private): ' + key);
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(BASE_COLS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, BASE_COLS.length).setFontWeight('bold');
  }
  return sh;
}

function doPost(e) {
  const raw = e && e.postData && e.postData.contents;
  if (!raw || raw.length > 60000) return out_({ ok: false, error: 'bad_request' });
  let body;
  try { body = JSON.parse(raw); } catch (_) { return out_({ ok: false, error: 'bad_json' }); }
  if (!body || !/^[a-f0-9]{16,40}$/.test(String(body.id || ''))) return out_({ ok: false, error: 'bad_id' });

  const answers = clean_(body.answers);
  const flat = flatten_(answers);
  const status = body.status === 'complete' ? 'complete' : 'partial';

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_();
    let headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    const missing = Object.keys(flat).filter((k) => headers.indexOf(k) < 0).sort();
    if (missing.length) {
      sh.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
      headers = headers.concat(missing);
    }

    const rec = Object.assign({}, flat, {
      id: body.id,
      status: status,
      last_step: str_(body.step, 40),
      started_at: str_(body.startedAt, 40),
      updated_at: new Date().toISOString(),
      duration_sec: Math.max(0, Math.min(Number(body.durationSec) || 0, 60 * 60 * 24 * 30)),
      device: str_(body.device, 20),
      version: str_(body.version, 20),
      answers_json: JSON.stringify(answers),
    });
    const row = headers.map((hd) => (rec[hd] !== undefined ? rec[hd] : ''));

    const last = sh.getLastRow();
    const hit = last > 1 ? sh.getRange(2, 1, last - 1, 1).createTextFinder(body.id).matchEntireCell(true).findNext() : null;
    if (hit) {
      const r = hit.getRow();
      // A late "partial" ping must never overwrite a completed response.
      if (sh.getRange(r, 2).getValue() === 'complete' && status !== 'complete') return out_({ ok: true, skipped: true });
      sh.getRange(r, 1, 1, row.length).setValues([row]);
    } else {
      sh.appendRow(row);
    }
    return out_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

// Dashboard reads: GET ?key=<ADMIN_KEY>
function doGet(e) {
  const key = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!key || !e || !e.parameter || e.parameter.key !== key) return out_({ ok: true, service: 'conversation-check-in' });
  const sh = sheet_();
  const values = sh.getDataRange().getValues();
  const headers = values.shift();
  const idx = (n) => headers.indexOf(n);
  const rows = values.filter((v) => v[idx('id')]).map((v) => {
    let answers = {};
    try { answers = JSON.parse(v[idx('answers_json')] || '{}'); } catch (_) {}
    return {
      id: v[idx('id')], status: v[idx('status')], last_step: v[idx('last_step')],
      started_at: v[idx('started_at')], updated_at: v[idx('updated_at')],
      duration_sec: v[idx('duration_sec')], device: v[idx('device')], version: v[idx('version')],
      answers: answers,
    };
  });
  return out_({ ok: true, rows: rows });
}

function clean_(a) {
  const out = {};
  if (!a || typeof a !== 'object') return out;
  Object.keys(a).slice(0, 60).forEach((k) => {
    if (!/^[a-z0-9_]{1,40}$/.test(k)) return;
    const v = a[k];
    if (Array.isArray(v)) out[k] = v.slice(0, 30).map((x) => str_(x, 60)).filter(Boolean);
    else if (typeof v === 'string') out[k] = str_(v, 3000);
    else if (typeof v === 'number' && isFinite(v)) out[k] = v;
  });
  return out;
}

function flatten_(a) {
  const out = {};
  Object.keys(a).forEach((k) => {
    const v = a[k];
    out[k] = Array.isArray(v) ? v.join(' | ') : typeof v === 'string' ? safe_(v) : v;
  });
  return out;
}

function str_(v, max) { return v == null ? '' : String(v).slice(0, max); }
// Stop free text being interpreted as a spreadsheet formula.
function safe_(s) { return /^[=+\-@]/.test(s) ? "'" + s : s; }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
