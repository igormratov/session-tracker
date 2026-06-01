import { state, dispatch } from './state.js';
import { parseDate, validateTask } from './parser.js';
import { hasExamOnDate } from './filters.js';
import { formatDate, toast } from './utils.js';

export function openEditModal(id) {
  const t = state.tasks.find(x => x.id === id);
  if (!t) return;
  document.getElementById('editId').value = id;
  document.getElementById('editCategory').value = t.category;
  document.getElementById('editSubtype').value = t.subtype;
  document.getElementById('editTitle').value = t.title;
  document.getElementById('editDesc').value = t.description || '';
  document.getElementById('editDate').value = t.date || '';
  document.getElementById('editTime').value = t.time || '';
  document.getElementById('editAudience').value = t.audience || '';
  document.getElementById('editPriority').value = t.priority || 2;
  document.getElementById('editAcceptance').value = t.acceptance_status || 'not_submitted';
  document.getElementById('editEffort').value = t.estimated_effort || '';
  document.getElementById('editMinDate').value = t.min_date || '';
  document.getElementById('editLink').value = t.link || '';
  document.getElementById('editComment').value = t.comment || '';
  document.getElementById('editConflict').style.display = 'none';
  document.getElementById('editModal').classList.add('open');
}

export function closeModal() {
  document.getElementById('editModal').classList.remove('open');
}

export function saveEditFromForm() {
  const id = document.getElementById('editId').value;
  const date = parseDate(document.getElementById('editDate').value);
  const category = document.getElementById('editCategory').value;

  const updates = {
    category,
    subtype: document.getElementById('editSubtype').value,
    title: document.getElementById('editTitle').value.trim(),
    description: document.getElementById('editDesc').value.trim(),
    date,
    time: document.getElementById('editTime').value.trim(),
    audience: document.getElementById('editAudience').value.trim(),
    priority: Number(document.getElementById('editPriority').value || 2),
    acceptance_status: document.getElementById('editAcceptance').value,
    estimated_effort: document.getElementById('editEffort').value,
    min_date: parseDate(document.getElementById('editMinDate').value),
    link: document.getElementById('editLink').value.trim(),
    comment: document.getElementById('editComment').value.trim(),
    updated_at: new Date().toISOString(),
    updated_by: state.currentUser
  };

  const err = validateTask({ id, ...updates });
  if (err) { toast(err); return; }

  if (category === 'debt' && date && hasExamOnDate(date)) {
    const conflict = document.getElementById('editConflict');
    conflict.style.display = 'block';
    conflict.textContent = '⚠️ Внимание: в этот день уже есть экзамен.';
  }

  dispatch('TASK_UPDATE', { id, updates });
  closeModal();
}

export function openRescheduleModal(id) {
  document.getElementById('rescheduleId').value = id;
  document.getElementById('rescheduleDate').value = '';
  document.getElementById('rescheduleConflict').style.display = 'none';
  document.getElementById('rescheduleModal').classList.add('open');
}

export function closeRescheduleModal() {
  document.getElementById('rescheduleModal').classList.remove('open');
}

export function confirmRescheduleFromForm() {
  const id = document.getElementById('rescheduleId').value;
  const newDate = parseDate(document.getElementById('rescheduleDate').value);
  if (!newDate) { toast('Введите корректную дату'); return; }

  if (hasExamOnDate(newDate)) {
    const conflict = document.getElementById('rescheduleConflict');
    conflict.style.display = 'block';
    conflict.textContent = '⚠️ Внимание: в этот день уже есть экзамен.';
  }

  dispatch('TASK_UPDATE', { id, updates: { date: newDate, updated_at: new Date().toISOString(), updated_by: state.currentUser } });
  closeRescheduleModal();
}

// Допиши в самый конец js/modals.js, если их там нет:
export function showSettings() {
  const panel = document.getElementById('settingsPanel');
  if (panel) {
    panel.classList.toggle('open');
    document.getElementById('addForm').classList.remove('open');
  }
}