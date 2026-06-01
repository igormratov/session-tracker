import { state } from './state.js';
import { dateToStr } from './parser.js';
import { isSameDay } from './utils.js';

export function isExamModeActive() {
  // Заглушка: пока возвращает false. 
  // Позже привяжем к тумблеру в настройках state.examMode
  return state.examMode === true;
}

export function hasExamOnDate(dateStr) {
  return state.tasks.some(t =>
    t.category === 'session' && t.subtype === 'Экзамен' &&
    t.status === 'active' && isSameDay(t.date, dateStr)
  );
}

export function getFilteredTasks() {
  let tasks = [...state.tasks];
  const now = new Date();
  const todayStr = dateToStr(now);
  
  const endDate = new Date();
  endDate.setDate(now.getDate() + Number(state.periodDays || 7));
  const endDateStr = dateToStr(endDate);

  if (state.activeTab === 'archive') {
    tasks = tasks.filter(t => t.status === 'completed' || t.status === 'deleted');
  } else {
    tasks = tasks.filter(t => t.status === 'active');

    if (state.activeTab === 'session') {
      tasks = tasks.filter(t => t.category === 'session');
    } else if (state.activeTab === 'debts') {
      tasks = tasks.filter(t => t.category === 'debt');
    }

    tasks = tasks.filter(t => {
      if (!t.date) return false;
      return t.date >= todayStr && t.date <= endDateStr;
    });

    tasks = tasks.filter(t => {
      if (t.min_date) return todayStr >= t.min_date;
      return true;
    });

    // Отработка ручного режима экзаменов (пока выключен)
    if (isExamModeActive()) {
      tasks = tasks.filter(t => {
        if (t.category === 'debt' && t.priority === 3) return false;
        return true;
      });
    }
  }

  const catFilter = document.getElementById('filterCategory').value;
  if (catFilter === 'session') tasks = tasks.filter(t => t.category === 'session' && t.subtype === 'Экзамен');
  else if (catFilter === 'session-consult') tasks = tasks.filter(t => t.category === 'session' && t.subtype === 'Консультация');
  else if (catFilter === 'session-prep') tasks = tasks.filter(t => t.category === 'session' && t.subtype === 'Подготовка');
  else if (catFilter === 'debt') tasks = tasks.filter(t => t.category === 'debt');

  const accFilter = document.getElementById('filterAcceptance').value;
  if (accFilter) tasks = tasks.filter(t => t.acceptance_status === accFilter);

  // СТРОГАЯ ХРОНОЛОГИЧЕСКАЯ СОРТИРОВКА
  tasks.sort((a, b) => {
    const dateA = a.date || '9999-12-31';
    const dateB = b.date || '9999-12-31';
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    
    const timeA = a.time || '23:59';
    const timeB = b.time || '23:59';
    return timeA.localeCompare(timeB);
  });

  return tasks;
}