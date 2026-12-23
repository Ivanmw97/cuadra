import { onBeforeUnmount, ref, watch } from 'vue';
import { splashActive } from './useSplash';

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function useCountUp(source: () => number, duration = 900) {
  const value = ref(0);
  let frame = 0;

  function animate(to: number) {
    cancelAnimationFrame(frame);
    if (reduceMotion() || typeof requestAnimationFrame === 'undefined') {
      value.value = to;
      return;
    }
    const from = value.value;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      value.value = Math.round(from + (to - from) * eased);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  // Con la bienvenida en pantalla el contador espera a que se levante para que se vea.
  watch([source, splashActive], ([to, splash]) => {
    if (!splash) animate(to);
  }, { immediate: true });
  onBeforeUnmount(() => cancelAnimationFrame(frame));

  return value;
}
