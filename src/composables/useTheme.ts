import { ref } from 'vue';

export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'theme';
const ACCENT_KEY = 'accent';

export const ACCENTS = [
  { id: 'esmeralda', name: 'Esmeralda', swatch: '#0f6b4f' },
  { id: 'azul', name: 'Azul', swatch: '#1f5fa8' },
  { id: 'violeta', name: 'Violeta', swatch: '#6b4fa0' },
  { id: 'ambar', name: 'Ámbar', swatch: '#a8650b' },
  { id: 'rosa', name: 'Rosa', swatch: '#b0407a' }
] as const;

export type AccentId = (typeof ACCENTS)[number]['id'];

function read(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

function readAccent(): AccentId {
  try {
    const stored = localStorage.getItem(ACCENT_KEY);
    return ACCENTS.find(a => a.id === stored)?.id ?? 'esmeralda';
  } catch {
    return 'esmeralda';
  }
}

const preference = ref<ThemePreference>(read());
const accent = ref<AccentId>(readAccent());

function apply() {
  const dark =
    preference.value === 'dark' ||
    (preference.value === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  if (accent.value === 'esmeralda') delete document.documentElement.dataset.accent;
  else document.documentElement.dataset.accent = accent.value;
}

export function initTheme() {
  apply();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply);
}

export function useTheme() {
  function setPreference(value: ThemePreference) {
    preference.value = value;
    try {
      if (value === 'system') localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Sin almacenamiento la preferencia solo vive durante la sesión.
    }
    apply();
  }

  function setAccent(value: AccentId) {
    accent.value = value;
    try {
      if (value === 'esmeralda') localStorage.removeItem(ACCENT_KEY);
      else localStorage.setItem(ACCENT_KEY, value);
    } catch {
      // Sin almacenamiento el color solo vive durante la sesión.
    }
    apply();
  }

  return { preference, setPreference, accent, setAccent };
}
