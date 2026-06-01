import { loadLocal, exportCSV, exportJSON, handleJSONImport, handleCSVImport, exportForAI } from './storage.js';
import { showSettings, closeModal, saveEditFromForm, closeRescheduleModal, confirmRescheduleFromForm } from './modals.js';
import { state, dispatch } from './state.js';
import { connectSupabase, loadTasksFromSupabase } from './sync.js';
import { parseDate, validateTask, parseQuickInput, dateToStr } from './parser.js';
import { hasExamOnDate } from './filters.js';
import { toast } from './utils.js';

async function init() {
  const savedTheme = localStorage.getItem('sess_track_theme');
  if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
  updateThemeToggleUI();
  updateExamModeToggleUI();

  connectSupabase();
  await loadTasksFromSupabase();

  bindUIEvents();
  dispatch('SET_USER', state.currentUser);
}

function updateThemeToggleUI() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const el = document.getElementById('themeToggle');
  if (el) el.classList.toggle('on', isDark);
}

function updateExamModeToggleUI() {
  const el = document.getElementById('examModeToggle');
  if (el) el.classList.toggle('on', state.examMode);
}

function bindUIEvents() {
  document.getElementById('tabsBar').addEventListener('click', (e) => {
    const tabBtn = e.target.closest('.tab');
    if (!tabBtn) return;
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    tabBtn.classList.add('active');
    dispatch('SET_TAB', tabBtn.dataset.tab);
    
    const showPeriod = tabBtn.dataset.tab !== 'archive';
    document.getElementById('periodBar').style.display = showPeriod ? 'flex' : 'none';
    document.getElementById('filtersBar').style.display = showPeriod ? 'flex' : 'none';
  });

  document.getElementById('periodBar').addEventListener('click', (e) => {
    const pBtn = e.target.closest('.period-btn');
    if (!pBtn) return;
    document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
    pBtn.classList.add('active');
    dispatch('SET_PERIOD', pBtn.dataset.days);
  });

  document.getElementById('filterCategory').addEventListener('change', () => dispatch('SET_TAB', state.activeTab));
  document.getElementById('filterAcceptance').addEventListener('change', () => dispatch('SET_TAB', state.activeTab));

  const btnSettings = document.getElementById('btnSettings');
  if (btnSettings) {
    btnSettings.addEventListener('click', showSettings);
  }

  // --- ЛОГИКА ОКНА "О ПРИЛОЖЕНИИ" И КНОПКИ ИИ ---
  document.getElementById('appLogoTitle').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('aboutModal').classList.add('open');
  });

  document.getElementById('btnAboutClose').addEventListener('click', () => {
    document.getElementById('aboutModal').classList.remove('open');
  });

  document.getElementById('btnExportForAI').addEventListener('click', exportForAI);


  const triggerTheme = () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('sess_track_theme', 'light');
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem('sess_track_theme', 'dark');
    }
    updateThemeToggleUI();
  };
  document.getElementById('btnToggleTheme').addEventListener('click', triggerTheme);
  document.getElementById('themeToggle').addEventListener('click', triggerTheme);

  document.getElementById('examModeToggle').addEventListener('click', () => {
    dispatch('TOGGLE_EXAM_MODE');
    updateExamModeToggleUI();
    if (state.examMode) {
      toast('⚡ Режим экзаменов активирован');
    }
  });

  const btnLoginAuth = document.getElementById('btnLoginAuth');
  if (btnLoginAuth) {
    btnLoginAuth.addEventListener('click', async () => {
      const role = document.getElementById('authRole').value;
      const pin = document.getElementById('pinInput').value.trim();
      if (!pin) return toast('Введите PIN-код');
      
      const emailMap = {
        'Студент': 'student@strack.app',
        'Папа': 'papa@strack.app',
        'Мама': 'mama@strack.app'
      };
      
      toast('Проверка PIN-кода...');
      
      const { data, error } = await window.supabaseClient.auth.signInWithPassword({
        email: emailMap[role],
        password: pin
      });
      
      if (error || !data.session) {
        toast('❌ Неверный PIN-код');
      } else {
        dispatch('SET_USER', role);
        toast(`✅ Вход выполнен: ${role}`);
        document.getElementById('pinInput').value = '';
        loadTasksFromSupabase();
      }
    });
  }

  document.getElementById('btnManualSync').addEventListener('click', () => loadTasksFromSupabase().then(() => toast('Синхронизация завершена')));
  document.getElementById('btnExportCSV').addEventListener('click', exportCSV);
  document.getElementById('btnExportJSON').addEventListener('click', exportJSON);
  document.getElementById('btnTriggerJSONFile').addEventListener('click', () => document.getElementById('jsonFileInput').click());
  document.getElementById('jsonFileInput').addEventListener('change', handleJSONImport);

  document.getElementById('btnOpenAddForm').addEventListener('click', () => {
    document.getElementById('addForm').classList.add('open');
    document.getElementById('settingsPanel').classList.remove('open');
    document.getElementById('addDate').value = dateToStr(new Date());
  });
  document.getElementById('btnAddCancel').addEventListener('click', () => {
    document.getElementById('addForm').classList.remove('open');
    document.getElementById('addConflict').style.display = 'none';
  });
  
  document.getElementById('btnAddSave').addEventListener('click', () => {
    const category = document.getElementById('addCategory').value;
    const date = parseDate(document.getElementById('addDate').value);

    const payload = {
      category,
      subtype: document.getElementById('addSubtype').value,
      title: document.getElementById('addTitle').value.trim(),
      description: document.getElementById('addDesc').value.trim(),
      date,
      time: document.getElementById('addTime').value.trim(),
      audience: document.getElementById('addAudience').value.trim(),
      priority: Number(document.getElementById('addPriority').value || 2),
      status: 'active',
      acceptance_status: 'not_submitted',
      min_date: parseDate(document.getElementById('addMinDate').value),
      estimated_effort: document.getElementById('addEffort').value,
      comment: document.getElementById('addComment').value.trim(),
      link: document.getElementById('addLink').value.trim()
    };

    const err = validateTask(payload);
    if (err) { toast(err); return; }

    if (category === 'debt' && date && hasExamOnDate(date)) {
      document.getElementById('addConflict').style.display = 'block';
      document.getElementById('addConflict').textContent = '⚠️ Внимание: в этот день уже есть экзамен.';
    }

    dispatch('TASK_CREATE', payload);
    document.getElementById('addForm').classList.remove('open');
  });

  const runQuickAdd = () => {
    const txt = document.getElementById('quickInput').value.trim();
    if (!txt) return;
    const parsed = parseQuickInput(txt);
    dispatch('TASK_CREATE', parsed);
    document.getElementById('quickInput').value = '';
  };
  document.getElementById('btnQuickAdd').addEventListener('click', runQuickAdd);
  document.getElementById('quickInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') runQuickAdd(); });

  const csvFileInput = document.getElementById('csvFileInput');
  if (csvFileInput) {
    csvFileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      handleCSVImport(file);
    });
  }

  document.getElementById('btnEditClose').addEventListener('click', closeModal);
  document.getElementById('btnEditCancel').addEventListener('click', closeModal);
  document.getElementById('btnEditSave').addEventListener('click', saveEditFromForm);

  document.getElementById('btnRescheduleClose').addEventListener('click', closeRescheduleModal);
  document.getElementById('btnRescheduleCancel').addEventListener('click', closeRescheduleModal);
  document.getElementById('btnRescheduleConfirm').addEventListener('click', confirmRescheduleFromForm);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('open'));
      document.getElementById('addForm').classList.remove('open');
      document.getElementById('settingsPanel').classList.remove('open');
      document.getElementById('aboutModal').classList.remove('open');
    }
  });
}

document.addEventListener('DOMContentLoaded', init);