import { saveLocal } from './storage.js';
import { saveTaskToSupabase, updateTaskInSupabase, loadTasksFromSupabase } from './sync.js';
import { render } from './render.js';
import { normalizeTask } from './parser.js';

export const DEV = true;
export const APP_VERSION = 3;
export const SCHEMA_VERSION = 1;

export const state = {
  tasks: [],
  activeTab: 'all',
  periodDays: 7,
  currentUser: localStorage.getItem('sess_track_user') || 'Студент',
  examMode: localStorage.getItem('sess_track_exam_mode') === 'true', // Запоминаем состояние режима
  undoItem: null,
  undoTimer: null
};

export function log(...args) {
  if (DEV) console.log('[DEV_LOG]:', ...args);
}

export async function dispatch(action, payload) {
  log('Dispatch action:', action, payload);
  
  try {
    switch (action) {
      case 'SET_TASKS':
        state.tasks = payload.map(t => normalizeTask(t));
        break;

        case 'TASK_CREATE': {
        // Автоматически прикрепляем автора перед сохранением
        payload.updated_by = state.currentUser; 
        
        const newTask = normalizeTask(payload);
        const dbTask = { ...newTask };
        delete dbTask.id; 
        delete dbTask.schema_version; 
        await saveTaskToSupabase(dbTask);
        break;
      }

      case 'TASK_UPDATE': {
        const idx = state.tasks.findIndex(x => x.id === payload.id);
        if (idx !== -1) {
          // Автоматически фиксируем, кто последним внес изменения
          payload.updates.updated_by = state.currentUser; 
          
          state.tasks[idx] = normalizeTask({ ...state.tasks[idx], ...payload.updates });
          await updateTaskInSupabase(payload.id, state.tasks[idx]);
        }
        break;
      }

      case 'SET_USER':
        state.currentUser = payload;
        localStorage.setItem('sess_track_user', payload);
        break;

      case 'SET_TAB':
        state.activeTab = payload;
        break;

      case 'SET_PERIOD':
        state.periodDays = isNaN(payload) ? payload : Number(payload);
        break;

      case 'TOGGLE_EXAM_MODE':
        // Переключаем и сохраняем в память телефона/браузера
        state.examMode = !state.examMode;
        localStorage.setItem('sess_track_exam_mode', state.examMode);
        break;

      default:
        console.warn('Unknown action types:', action);
    }
    
    if (action === 'TASK_CREATE' || action === 'TASK_UPDATE') {
      await loadTasksFromSupabase();
    } else {
      render(); // Автоматически перерисует список и покажет/скроет баннер
    }
    
  } catch (e) {
    console.error(`Ошибка при выполнении action ${action}:`, e);
  }
}