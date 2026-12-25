// Расчёт цикла по отмеченным дням месячных
// Начало месячных = день с отметкой, перед которым отметки не было

const DAY = 24 * 3600 * 1000;

function toDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function diffDays(a, b) {
  return Math.round((toDate(b) - toDate(a)) / DAY);
}

export function addDays(key, n) {
  const d = toDate(key);
  d.setDate(d.getDate() + n);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function average(list, fallback) {
  if (list.length === 0) return fallback;
  return Math.round(list.reduce((s, x) => s + x, 0) / list.length);
}

// periodDays = отсортированный список дат с месячными
export function cycleInfo(periodDays, today) {
  if (periodDays.length === 0) return null;
  const set = new Set(periodDays);

  // начала месячных и длина каждых месячных
  const starts = [];
  const lengths = [];
  for (const day of periodDays) {
    if (!set.has(addDays(day, -1))) {
      starts.push(day);
      lengths.push(1);
    } else {
      lengths[lengths.length - 1] += 1;
    }
  }

  // длина цикла = среднее между началами (берём правдоподобные 15-60 дней, последние 6)
  const gaps = [];
  for (let i = 1; i < starts.length; i++) gaps.push(diffDays(starts[i - 1], starts[i]));
  const cycleLength = average(gaps.filter((g) => g >= 15 && g <= 60).slice(-6), 28);
  const periodLength = average(lengths.filter((l) => l > 1).slice(-6), 5); // если отмечен только первый день, считаем 5

  const lastStart = starts.filter((s) => s <= today).pop() || starts[0];
  const cycleDay = diffDays(lastStart, today) + 1;
  const nextStart = addDays(lastStart, cycleLength);
  const daysUntil = diffDays(today, nextStart); // меньше 0 = задержка

  // дни прогноза следующих месячных (для календаря)
  const predicted = [];
  for (let i = 0; i < periodLength; i++) predicted.push(addDays(nextStart, i));

  return { cycleDay, cycleLength, periodLength, nextStart, daysUntil, inPeriod: set.has(today), predicted };
}
