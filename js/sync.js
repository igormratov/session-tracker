import { state, dispatch, log } from './state.js';
import { normalizeTask } from './parser.js';
import { toast } from './utils.js';
import { render } from './render.js';

// ВСТАВЬ СВОИ ДАННЫЕ ОТ SUPABASE СЮДА
const SUPABASE_URL = 'https://ВАШ_АДРЕС.supabase.co';
const SUPABASE_KEY = 'ВАШ_ANON_KEY';

export function connectSupabase() {
  try {
    // Подключаемся, используя вшитые ключи
    window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    log('Supabase клиент инициализирован');
  } catch(e) { console.error('Ошибка инициализации Supabase клиента:', e); }
}

export async function loadTasksFromSupabase() {
  if (!window.supabaseClient) return;
  try {
    log('Загрузка данных из Supabase...');
    const { data, error } = await window.supabaseClient.from('tasks').select('*').order('date', { ascending: true });
    
    // Если ошибка доступа (например, не залогинен), тихо прерываемся
    if (error) throw error;
    
    if (Array.isArray(data)) {
      if (data.length > 0) {
        state.tasks = data.map(t => normalizeTask(t));
      } else {
        state.tasks = [];
      }
      render();
    }
  } catch(e) {
    console.error('Ошибка Supabase Sync:', e.message);
    // Не выводим тост с ошибкой, если юзер просто еще не ввел пин-код
  }
}

export async function saveTaskToSupabase(task) {
  if (!window.supabaseClient) return;
  try {
    const { error } = await window.supabaseClient.from('tasks').insert(task);
    if (error) throw error;
    log('Задача успешно записана в Supabase:', task.title);
  } catch(e) { 
    console.error('Supabase Save Error:', e); 
    toast('Ошибка сохранения в БД');
  }
}

export async function updateTaskInSupabase(id, updates) {
  if (!window.supabaseClient) return;
  try {
    const fieldsToUpdate = { ...updates };
    delete fieldsToUpdate.id;

    const { error } = await window.supabaseClient.from('tasks').update(fieldsToUpdate).eq('id', id);
    if (error) throw error;
  } catch(e) { 
    console.error('Supabase Update Error:', e);
    toast('Ошибка обновления в БД');
  }
}