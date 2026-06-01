export function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatDateShort(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  const days = ['вс','пн','вт','ср','чт','пт','сб'];
  return `${d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })} (${days[d.getDay()]})`;
}

export function formatTime(timeStr) {
  if (!timeStr) return '';
  return timeStr.substring(0, 5);
}

export function escHtml(s) {
  if (!s) return '';
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

export function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3000);
}

export function isSameDay(d1, d2) {
  if (!d1 || !d2) return false;
  return d1.substring(0, 10) === d2.substring(0, 10);
}

export function daysUntil(dateStr) {
  if (!dateStr) return 9999;
  const target = new Date(dateStr + 'T00:00:00');
  const now = new Date();
  target.setHours(0,0,0,0);
  now.setHours(0,0,0,0);
  return Math.ceil((target - now) / 86400000);
}
