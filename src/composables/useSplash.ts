import { ref } from 'vue';

const SEEN_KEY = 'splashSeen';

const hasSeen = () => {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
};

// Mientras la bienvenida está en pantalla, las animaciones de la página esperan a que se levante.
export const splashActive = ref(!hasSeen());

export function markSplashSeen() {
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Sin sessionStorage la bienvenida simplemente se repite al recargar.
  }
}
