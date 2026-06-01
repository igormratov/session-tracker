import { state, dispatch } from './state.js';
import { normalizeTask, parseDate } from './parser.js';
import { formatDate, toast } from './utils.js';

// Экспорт для ИИ (AI Prompting) с фокусом на выбранный период
export function exportForAI() {
  const activeTasks = state.tasks.filter(t => t.status !== 'deleted' && t.status !== 'completed');

  if (activeTasks.length === 0) {
    toast('Нет активных задач для экспорта');
    return;
  }

  const exams = activeTasks.filter(t => t.category === 'session');
  const debts = activeTasks.filter(t => t.category === 'debt');

  const acceptLabels = {
    'not_submitted': 'Не сдано (нужно делать)',
    'prepared': 'Подготовлено (ждет сдачи преподавателю)',
    'submitted': 'Сдано на проверку',
    'accepted': 'Принято'
  };

  // Красивое форматирование выбранного периода
  const periodMap = {
    0: 'сегодня',
    1: 'завтра',
    3: 'ближайшие 3 дня',
    7: 'ближайшие 7 дней',
    10: 'ближайшие 10 дней',
    14: 'ближайшие 14 дней',
    60: 'ближайшие 60 дней'
  };
  const periodStr = periodMap[state.periodDays] || `ближайшие ${state.periodDays} дн.`;

  let prompt = `Привет! Выступи в роли строгого, но поддерживающего ИИ-ментора по тайм-менеджменту и учебе. Ниже представлена моя текущая ситуация: расписание сессии и список "хвостов" (долгов).\n\n`;
  
  // Умный фокус ИИ
  prompt += `ВАЖНО: Я передаю тебе полный список, чтобы ты видел глобальную картину и понимал общую нагрузку. НО мой текущий горизонт планирования — это ${periodStr.toUpperCase()}.\n\n`;
  prompt += `Твоя задача: проанализировать эти данные и составить для меня четкий, пошаговый план действий ИМЕННО на этот период (${periodStr}), учитывая надвигающиеся дедлайны из глобальной картины. Подскажи, за что мне браться прямо сейчас, а про что пока можно смело забыть. Обязательно учитывай приоритеты, сроки и статусы задач.\n\n`;

  if (exams.length > 0) {
    prompt += `📚 ТЕКУЩАЯ СЕССИЯ:\n`;
    exams.sort((a,b) => (a.date||'').localeCompare(b.date||'')).forEach(t => {
      prompt += `- ${t.subtype}: ${t.title} (Дата: ${t.date ? formatDate(t.date) : 'Не назначена'}${t.time ? ', Время: ' + t.time : ''})\n`;
    });
    prompt += `\n`;
  }

  if (debts.length > 0) {
    prompt += `⚠️ МОИ ДОЛГИ (ХВОСТЫ):\n`;
    debts.sort((a,b) => a.priority - b.priority).forEach(t => {
      const status = acceptLabels[t.acceptance_status] || t.acceptance_status;
      const effort = t.estimated_effort ? `[Оценка времени: ${t.estimated_effort}]` : '';
      const prio = t.priority === 1 ? '🔥 ВЫСОКИЙ ПРИОРИТЕТ' : (t.priority === 2 ? 'Средний приоритет' : 'Низкий приоритет');
      prompt += `- ${t.title} (${t.subtype}). ${prio}. Статус: ${status}. ${effort}\n`;
      if (t.date) prompt += `  Запланированная дата сдачи: ${formatDate(t.date)}\n`;
    });
  }

  navigator.clipboard.writeText(prompt).then(() => {
    toast(`🤖 Промпт скопирован (фокус: ${periodStr})`);
  }).catch(err => {
    console.error('Copy error', err);
    toast('Ошибка копирования');
  });
}

// Импорт CSV с защитой от дублей и нормализацией
export function handleCSVImport(file) {
  if (!file) return;

  Papa.parse(file, {
    header: true,
    skipEmptyLines: true,
    complete: async function(results) {
      const resEl = document.getElementById('importResult');
      let added = 0, skipped = 0, errors = 0;
      const errs = [];

      results.data.forEach((row, i) => {
        try {
          const vals = Object.values(row).map(v => (v || '').trim());
          const keys = Object.keys(row).map(k => k.trim().toLowerCase());

          let category = '', dateStr = '', time = '', audience = '', title = '', subtype = '', comment = '';

          keys.forEach((k, idx) => {
            const v = vals[idx];
            if (/категор/i.test(k) || k === 'category') category = v.toLowerCase();
            else if (/дат/i.test(k) || k === 'date') dateStr = v;
            else if (/врем/i.test(k) || /время/i.test(k) || k === 'time') time = v;
            else if (/ауд/i.test(k) || k === 'audience') audience = v;
            else if (/предмет|назван|title|subject/i.test(k)) title = v;
            else if (/тип|subtype|type|вид/i.test(k)) subtype = v;
            else if (/коммент|comment/i.test(k)) comment = v;
          });

          if (category === 'session' || category === 'сессия') category = 'session';
          else if (category === 'debt' || category === 'хвост') category = 'debt';

          const typeMap = {
            'экзамен': 'Экзамен', 'exam': 'Экзамен',
            'консультация': 'Консультация', 'consultation': 'Консультация',
            'подготовка': 'Подготовка', 'prep': 'Подготовка',
            'лабораторная': 'Лабораторная', 'lab': 'Лабораторная', 'лаба': 'Лабораторная',
            'курсовая': 'Курсовая', 'курсовой': 'Курсовая',
            'контрольная': 'Контрольная', 'пересдача': 'Пересдача', 'пропуск': 'Пропуск'
          };

          const normType = subtype.toLowerCase().replace(/[.]$/, '');
          subtype = typeMap[normType] || subtype || 'Лабораторная';

          if (!title) { errors++; errs.push(`Строка ${i + 2}: нет названия`); return; }

          const date = parseDate(dateStr);

          const isDup = state.tasks.some(t =>
            t.title === title && t.subtype === subtype && t.date === date && t.time === time && t.status === 'active'
          );
          
          if (isDup) {
            skipped++;
            updateResultUI(resEl, added, skipped, errors, errs);
            return;
          }

          const taskData = {
            category: category || 'session',
            subtype, title, description: '',
            date, time: time || '', audience: audience || '',
            priority: 2, status: 'active', comment: comment || ''
          };

          dispatch('TASK_CREATE', taskData);
          added++;
          updateResultUI(resEl, added, skipped, errors, errs);

        } catch (e) {
          errors++;
          errs.push(`Строка ${i + 2}: ${e.message}`);
          updateResultUI(resEl, added, skipped, errors, errs);
        }
      });
    }
  });
}

function updateResultUI(el, added, skipped, errors, errs) {
  if (!el) return;
  let html = `<div class="ok" style="color: green; font-weight: bold; margin-top: 8px;">✅ Обработано: ${added}, пропущено (дубли): ${skipped}</div>`;
  if (errors) html += `<div class="err" style="color: red; margin-top: 4px;">❌ Ошибки: ${errors}<br>${errs.join('<br>')}</div>`;
  el.innerHTML = html;
}

export function exportCSV() {
  const activeTasks = state.tasks.filter(t => t.status !== 'deleted');
  const csv = Papa.unparse(activeTasks.map(t => ({
    'Категория': t.category,
    'Дата': t.date ? formatDate(t.date) : '',
    'Время': t.time || '',
    'Аудитория': t.audience || '',
    'Предмет': t.title,
    'Тип': t.subtype,
    'Комментарий': t.comment || ''
  })));
  downloadFile('session_debts_export.csv', csv, 'text/csv;charset=utf-8;');
  toast('CSV экспортирован');
}

export function handleJSONImport(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = JSON.parse(e.target.result);
      if (Array.isArray(data)) {
        localStorage.setItem('sess_track_tasks_backup', localStorage.getItem('sess_track_tasks') || '[]');
        if (confirm(`Импортировать ${data.length} записей? Текущие данные будут замещены.`)) {
          dispatch('SET_TASKS', data);
          toast(`Успешно восстановлено ${data.length} записей`);
        }
      } else { toast('Ошибка: В JSON должен быть массив'); }
    } catch(err) { toast('Ошибка чтения JSON файла'); }
  };
  reader.readAsText(file);
  event.target.value = '';
}

export function exportJSON() {
  const data = JSON.stringify(state.tasks, null, 2);
  downloadFile('session_debts_backup.json', data, 'application/json');
  toast('Backup JSON сохранён');
}

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

export function saveLocal(tasks) {
  localStorage.setItem('sess_track_tasks', JSON.stringify(tasks));
}

export function loadLocal() {
  const local = localStorage.getItem('sess_track_tasks');
  if (local) {
    try {
      const data = JSON.parse(local);
      dispatch('SET_TASKS', data);
    } catch (e) {
      console.error('Ошибка разбора локального кэша задач', e);
    }
  }
}