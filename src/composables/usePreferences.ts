import { ref, watch } from 'vue';

export interface Preferences {
  splash: boolean;
  reduceMotion: boolean;
  paymentNotices: boolean;
}

const KEY = 'preferences';
const DEFAULTS: Preferences = { splash: true, reduceMotion: false, paymentNotices: true };

function read(): Preferences {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Preferences>) };
  } catch {
    return { ...DEFAULTS };
  }
}

const preferences = ref<Preferences>(read());

watch(
  preferences,
  value => {
    document.documentElement.classList.toggle('reduce-motion', value.reduceMotion);
    try {
      localStorage.setItem(KEY, JSON.stringify(value));
    } catch {
      // sin almacenamiento disponible: la preferencia solo dura la sesión
    }
  },
  { deep: true, immediate: true }
);

export function usePreferences() {
  return { preferences };
}
