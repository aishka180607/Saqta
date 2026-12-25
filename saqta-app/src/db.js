// Локальная база SQLite на телефоне: настройки (kv) и дневник по дням (days)
import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabaseSync('saqta.db');
db.execSync(`
  CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE IF NOT EXISTS days (
    date TEXT PRIMARY KEY,   -- '2026-12-23'
    period INTEGER,          -- 1 = месячные в этот день
    flow TEXT,               -- 'light', 'medium', 'heavy'
    symptoms TEXT,           -- JSON-список кодов, например ["cramps","nausea"]
    note TEXT
  );
`);

// симптомы, на которые смотрят правила (остальные считаются обычными)
export const ALARM_SYMPTOMS = ['bleeding', 'contact_bleeding', 'discharge', 'pain', 'pain_sex'];

// ---- настройки ----
export function getValue(key, fallback = null) {
  const row = db.getFirstSync('SELECT value FROM kv WHERE key = ?', key);
  return row ? JSON.parse(row.value) : fallback;
}

export function setValue(key, value) {
  db.runSync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', key, JSON.stringify(value));
}

// ---- дневник ----
// дата в местном времени, а не в UTC (иначе после полуночи в Алматы будет вчерашний день)
export function dayKey(date = new Date()) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

function fromRow(row) {
  return { ...row, period: row.period === 1, symptoms: JSON.parse(row.symptoms || '[]') };
}

export function getDay(date) {
  const row = db.getFirstSync('SELECT * FROM days WHERE date = ?', date);
  return row ? fromRow(row) : { date, period: false, flow: null, symptoms: [], note: '' };
}

export function saveDay(day) {
  const empty = !day.period && day.symptoms.length === 0 && !day.note;
  if (empty) {
    db.runSync('DELETE FROM days WHERE date = ?', day.date); // пустой день не храним
    return;
  }
  db.runSync(
    'INSERT OR REPLACE INTO days (date, period, flow, symptoms, note) VALUES (?, ?, ?, ?, ?)',
    day.date, day.period ? 1 : 0, day.period ? day.flow : null, JSON.stringify(day.symptoms), day.note || ''
  );
}

export function getAllDays() {
  return db.getAllSync('SELECT * FROM days ORDER BY date').map(fromRow);
}

// даты за последние 30 дней, когда был хотя бы один тревожный симптом
// (две отметки в один день = один день, иначе один плохой вечер выглядел бы как повтор)
export function recentAlarms() {
  const from = dayKey(new Date(Date.now() - 30 * 24 * 3600 * 1000));
  const rows = db.getAllSync('SELECT * FROM days WHERE date >= ?', from).map(fromRow);
  const dates = [];
  for (const day of rows) {
    const alarm = day.symptoms.some((s) => ALARM_SYMPTOMS.includes(s)
      && !(s === 'bleeding' && day.period)); // кровь во время месячных - это норма
    if (alarm) dates.push(day.date);
  }
  return dates;
}

export function clearAll() {
  // адрес сервера оставляем: это настройка, а не личные данные
  db.execSync("DELETE FROM kv WHERE key != 'api_url'; DELETE FROM days;");
}
