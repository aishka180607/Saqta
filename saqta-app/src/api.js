// Запросы к бэкенду Saqta (FastAPI на ноутбуке)
import { DEFAULT_API_URL } from './config';
import { getValue, recentAlarms } from './db';

async function request(path, body, timeoutMs = 120000) {
  const base = getValue('api_url', DEFAULT_API_URL);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// если запрос сорвался (сервер занят ответом ассистента, Wi-Fi моргнул), пробуем ещё 2 раза
async function withRetry(makeRequest) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await makeRequest();
    } catch (e) {
      console.log('request failed, attempt ' + attempt + ':', String(e)); // видно в окне expo start
      if (attempt >= 3) throw e;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}

// последний скрининг: из карточки "Прошли скрининг?" или из анкеты
function lastScreening(answers) {
  const saved = getValue('screening', null); // { year, result }
  if (saved) return saved;
  if (answers.last_screening == null) return { year: null, result: null };
  return { year: new Date().getFullYear() - answers.last_screening, result: null };
}

// ответы анкеты + скрининг + тревожные симптомы из дневника
export function toApiProfile(answers) {
  const screening = lastScreening(answers);
  return {
    birth_year: answers.birth_year,
    bmi: answers.bmi ?? null,
    smoking: answers.smoking ?? null,
    pregnancies: answers.pregnancies ?? null,
    hpv_vaccine: answers.hpv_vaccine ?? null,
    partners: answers.partners ?? null,
    first_sex_age: answers.first_sex_age ?? null,
    last_screening_year: screening.year,
    last_screening_result: screening.result, // 'normal', 'abnormal' или null
    diary: recentAlarms(), // только даты, сами симптомы с телефона не уходят
  };
}

export const predict = (answers) => withRetry(() => request('/predict', toApiProfile(answers), 30000));
export const chat = (question, answers) => request('/chat', { question, profile: answers ? toApiProfile(answers) : null });
export const health = () => withRetry(() => request('/health', null, 10000));
