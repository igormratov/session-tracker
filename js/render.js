import { state, dispatch } from './state.js';
import { getFilteredTasks, isExamModeActive } from './filters.js';
import { dateToStr } from './parser.js';
import { daysUntil, formatDateShort, formatTime, escHtml } from './utils.js';
import { openEditModal, openRescheduleModal } from './modals.js';

// Вспомогательная функция для определения недели
function getWeekStartInfo(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr + 'T00:00:00');
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Понедельник
  const start = new Date(d);
  start.setDate(diff);
  const end = new Date(start);
  end.setDate(start.getDate() + 6); // Воскресенье

  const formatDt = dt => dt.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  return `${formatDt(start)} — ${formatDt(end)}`;
}

export function render() {
  try {
    const list = document.getElementById('taskList');
    if (!list) return;

    const tasks = getFilteredTasks();
    const banner = document.getElementById('examModeBanner');

    // Отрисовка Баннера режима экзаменов (завязан на тумблер, который добавим позже)
    if (isExamModeActive() && state.activeTab !== 'archive') {
      banner.style.display = 'block';
      banner.textContent = `⚡ Режим экзаменов включен. Низкоприоритетные хвосты скрыты.`;
    } else {
      banner.style.display = 'none';
    }

    // Если список пуст
    if (tasks.length === 0) {
      const tabNames = { all: 'На выбранный период', session: 'По сессии', debts: 'По хвостам', archive: 'В архиве' };
      list.innerHTML = `<div class="empty-state"><div class="emoji">${state.activeTab === 'archive' ? '📦' : '🎉'}</div><div>${tabNames[state.activeTab] || 'На выбранный период'} задач нет</div></div>`;
      return;
    }

    list.innerHTML = '';
    
    let currentWeekStr = null;

    // Безопасный рендеринг через DOM Node Creation
    tasks.forEach(task => {
      // Логика добавления разделителей недель (кроме вкладки Архив)
      if (state.activeTab !== 'archive') {
        const weekStr = getWeekStartInfo(task.date);
        if (weekStr && weekStr !== currentWeekStr) {
          currentWeekStr = weekStr;
          const divider = document.createElement('div');
          divider.className = 'week-divider';
          divider.style.textAlign = 'center';
          divider.style.margin = '24px 0 12px';
          divider.style.fontSize = '12px';
          divider.style.fontWeight = 'bold';
          divider.style.color = 'var(--text2)';
          divider.style.textTransform = 'uppercase';
          divider.style.opacity = '0.7';
          divider.textContent = `— ${weekStr} —`;
          list.appendChild(divider);
        }
      }

      const card = createTaskCardNode(task);
      list.appendChild(card);
    });
  } catch(e) {
    console.error('Критический сбой рендеринга ленты задач:', e);
  }
}

function createTaskCardNode(t) {
  const card = document.createElement('div');
  const catClass = t.subtype === 'Экзамен' ? 'exam' : t.subtype === 'Консультация' ? 'consult' : t.subtype === 'Подготовка' ? 'prep' : 'debt';
  const typeClass = t.subtype === 'Экзамен' ? 'exam' : t.subtype === 'Consult' ? 'consult' : t.subtype === 'Подготовка' ? 'prep' : 'debt-type';
  const statusClass = t.status === 'completed' ? 'completed-card' : t.status === 'deleted' ? 'deleted-card' : '';
  
  card.className = `task-card ${catClass} ${statusClass}`;

  let dateStr = '';
  if (t.date) {
    dateStr = formatDateShort(t.date);
  }

  let timeAudStr = '';
  if (t.time) timeAudStr += `— ${formatTime(t.time)} `;
  if (t.audience) timeAudStr += `к. ${escHtml(t.audience)}`;

  const daysLeft = t.date ? daysUntil(t.date) : null;
  const daysBadge = daysLeft !== null && daysLeft >= 0 ? `<span style="font-size:11px; color:var(--text2); margin-left:4px;">(${daysLeft} дн.)</span>` : '';
  
  const descDisplay = t.description ? `<div class="task-desc">${escHtml(t.description)}</div>` : '';
  const commentDisplay = t.comment ? `<div class="task-desc" style="font-style:italic">💬 ${escHtml(t.comment)}</div>` : '';
  const linkDisplay = t.link ? `<div class="task-desc"><a href="${escHtml(t.link)}" target="_blank" style="color:var(--primary)">🔗 Материалы</a></div>` : '';
  const effortDisplay = t.estimated_effort ? `<span>⏱ ${t.estimated_effort}</span>` : '';

  const acceptLabels = { not_submitted: 'Не сдано', prepared: 'Подготовлено', submitted: 'Сдано', accepted: 'Принято' };
  const acceptClass = t.acceptance_status ? `accept-${t.acceptance_status}` : '';
  const priLabels = { 1: 'Высокий', 2: 'Средний', 3: 'Низкий' };
  const authorBadge = t.updated_by ? `<span style="font-size:11px; padding:2px 6px; background:var(--bg-hover); border-radius:4px; color:var(--text2); margin-left:8px;" title="Последним изменил: ${escHtml(t.updated_by)}">👤 ${escHtml(t.updated_by)}</span>` : '';

  let archiveBadgeHtml = '';
  if (state.activeTab === 'archive') {
    archiveBadgeHtml = t.status === 'deleted'
      ? `<span style="font-size:11px; font-weight:bold; color:var(--danger); margin-right:8px;">[УДАЛЕНО]</span>`
      : `<span style="font-size:11px; font-weight:bold; color:var(--success); margin-right:8px;">[ЗАВЕРШЕНО]</span>`;
  }

  // Новая верстка карточки: Фокус на времени
  card.innerHTML = `
    <div class="task-card-inner">
      <div class="task-header" style="align-items: flex-start;">
        <div style="display:flex; flex-direction:column; gap:4px; flex:1; min-width:0;">
          ${dateStr ? `<div style="font-size:15px; font-weight:bold; display:flex; align-items:center; flex-wrap:wrap;">
            ${dateStr} <span style="font-size:13px; font-weight:normal; color:var(--text2); margin-left:6px; white-space:nowrap;">${timeAudStr}</span> ${daysBadge}
          </div>` : ''}
          <div class="task-title" style="margin-top:2px;">${archiveBadgeHtml}${escHtml(t.title)}</div>
        </div>
        <span class="task-subtype ${typeClass}" style="margin-left:8px; white-space:nowrap;">${t.subtype || ''}</span>
      </div>
      <div class="task-meta" style="margin-top:8px;">
        ${t.category === 'debt' ? `<span class="priority-badge priority-${t.priority || 2}">Приоритет: ${priLabels[t.priority] || 'средний'}</span>` : ''}
        ${effortDisplay ? `<span>${effortDisplay}</span>` : ''}
        ${t.acceptance_status && t.category === 'debt' ? `<span class="acceptance-badge ${acceptClass}">${acceptLabels[t.acceptance_status] || ''}</span>` : ''}
        ${authorBadge}
      </div>
      ${descDisplay}
      ${commentDisplay}
      ${linkDisplay}
      <div class="task-actions"></div>
    </div>
  `;

  // Блок кнопок (остается без изменений)
  const actionsContainer = card.querySelector('.task-actions');

  if (t.status === 'deleted' || t.status === 'completed') {
    const btnRestore = document.createElement('button');
    btnRestore.className = 'btn btn-ghost btn-sm';
    btnRestore.textContent = '↩️ Восстановить в активные';
    btnRestore.addEventListener('click', () => dispatch('TASK_UPDATE', { id: t.id, updates: { status: 'active' } }));
    actionsContainer.appendChild(btnRestore);
  } else {
    if (t.category === 'debt') {
      const btnResched = document.createElement('button');
      btnResched.className = 'btn btn-ghost btn-sm';
      btnResched.textContent = '📅 Перенести';
      btnResched.addEventListener('click', () => openRescheduleModal(t.id));
      actionsContainer.appendChild(btnResched);

      const btnCycle = document.createElement('button');
      btnCycle.className = 'btn btn-ghost btn-sm';
      const cycleLabels = { not_submitted: 'prepared', prepared: 'submitted', submitted: 'accepted', accepted: 'not_submitted' };
      btnCycle.textContent = acceptLabels[t.acceptance_status] || 'Статус';
      btnCycle.addEventListener('click', () => dispatch('TASK_UPDATE', { id: t.id, updates: { acceptance_status: cycleLabels[t.acceptance_status] || 'not_submitted' } }));
      actionsContainer.appendChild(btnCycle);
    }

    const btnDone = document.createElement('button');
    btnDone.className = 'btn btn-success btn-sm';
    btnDone.textContent = '✅ Готово';
    btnDone.addEventListener('click', () => dispatch('TASK_UPDATE', { id: t.id, updates: { status: 'completed' } }));
    actionsContainer.appendChild(btnDone);

    const btnEdit = document.createElement('button');
    btnEdit.className = 'btn btn-ghost btn-sm';
    btnEdit.textContent = '✏️';
    btnEdit.addEventListener('click', () => openEditModal(t.id));
    actionsContainer.appendChild(btnEdit);

    const btnDel = document.createElement('button');
    btnDel.className = 'btn btn-ghost btn-sm';
    btnDel.style.color = 'var(--danger)';
    btnDel.textContent = '🗑';
    btnDel.addEventListener('click', () => {
      state.undoItem = { id: t.id, previousStatus: t.status };
      dispatch('TASK_UPDATE', { id: t.id, updates: { status: 'deleted' } });
      showUndoToast();
    });
    actionsContainer.appendChild(btnDel);
  }

  return card;
}

function showUndoToast() {
  const toastEl = document.getElementById('toast');
  toastEl.innerHTML = `Запись удалена <a href="#" id="undoLink">Отменить</a>`;
  toastEl.classList.add('show');
  
  document.getElementById('undoLink').addEventListener('click', (e) => {
    e.preventDefault();
    if (state.undoItem) {
      dispatch('TASK_UPDATE', { id: state.undoItem.id, updates: { status: state.undoItem.previousStatus } });
      state.undoItem = null;
    }
    toastEl.classList.remove('show');
  });

  clearTimeout(state.undoTimer);
  state.undoTimer = setTimeout(() => {
    toastEl.classList.remove('show');
    state.undoItem = null;
  }, 8000);
}