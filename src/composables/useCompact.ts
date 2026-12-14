import { onBeforeUnmount, ref } from 'vue';

// Verdadero en pantallas de escritorio, donde el Resumen se compacta para caber sin scroll.
export function useCompact(query = '(min-width: 1024px)') {
  const media = window.matchMedia(query);
  const compact = ref(media.matches);
  const update = (event: MediaQueryListEvent) => (compact.value = event.matches);
  media.addEventListener('change', update);
  onBeforeUnmount(() => media.removeEventListener('change', update));
  return compact;
}
