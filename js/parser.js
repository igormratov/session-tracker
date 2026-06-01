import { state, SCHEMA_VERSION } from './state.js';

export function normalizeTask(t) {
  const category = t.category || 'debt';
  return {
    id: t.id ? String(t.id) : (crypto.randomUUID ? crypto.randomUUID() : (+new Date()).toString(36)+Math.random().toString(36).slice(2)),
    category: category,
    subtype: t.subtype || '',
    title: t.title || '',
    description: t.description || '',
    date: t.date || null,
    time: t.time || '',
    audience: t.audience || '',
    priority: Number(t.priority || 2),
    estimated_effort: t.estimated_effort || '',
    acceptance_status: category === 'debt' ? (t.acceptance_status || 'not_submitted') : null,
    min_date: t.min_date || null,
    link: t.link || '',
    comment: t.comment || '',
    status: t.status || 'active',
    schema_version: t.schema_version || SCHEMA_VERSION,
    created_at: t.created_at || new Date().toISOString(),
    updated_at: t.updated_at || new Date().toISOString(),
    updated_by: t.updated_by || state.currentUser
  };
}

export function validateTask(task) {
  if (!task.title || task.title.trim() === '') return 'Название предмета обязательно';
  if (!task.category || !['session', 'debt'].includes(task.category)) return 'Некорректная категория';
  if (task.date && !/^\d{4}-\d{2}-\d{2}$/.test(task.date)) return 'Неверный формат даты внутренней схемы (должен быть YYYY-MM-DD)';
  return null;
}

export function dateToStr(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDate(str) {
  if (!str) return null;
  str = str.trim();
  
  let m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return str;

  m = str.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;

  m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;

  const today = new Date();
  if (/сегодня/i.test(str)) return dateToStr(today);
  if (/завтра/i.test(str)) {
    const d = new Date(today);
    d.setDate(d.getDate() + 1);
    return dateToStr(d);
  }
  if (/послезавтра/i.test(str)) {
    const d = new Date(today);
    d.setDate(d.getDate() + 2);
    return dateToStr(d);
  }
  return null;
}

// Детерминированный, предсказуемый Quick Add
export function parseQuickInput(input) {
  let category = 'debt';
  let subtype = 'Лабораторная';
  const today = new Date();
  let date = dateToStr(today);
  let title = input;

  const lower = input.toLowerCase();
  
  // ПОРЯДОК ВАЖЕН: сначала проверяем "послезавтра", так как оно включает в себя "завтра"
  if (/послезавтра/i.test(lower)) { 
    const t = new Date(today); t.setDate(t.getDate() + 2); date = dateToStr(t); 
    title = input.replace(/послезавтра/gi, '').trim(); 
  }
  else if (/завтра/i.test(lower)) { 
    const t = new Date(today); t.setDate(t.getDate() + 1); date = dateToStr(t); 
    title = input.replace(/завтра/gi, '').trim(); 
  }
  else if (/сегодня/i.test(lower)) { 
    title = input.replace(/сегодня/gi, '').trim(); 
  }

  // Очистка от лишних вводных слов
  title = title.replace(/^(сдавать|сдать|сделать|по)\s*/i, '').trim();
  if (!title) title = input;

  return { category, subtype, title, date, status: 'active' };
}
