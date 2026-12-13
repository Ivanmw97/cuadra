import { onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';

// El menú global "Crear" navega con ?new=1 y la pantalla abre su propio formulario.
export function useOpenFromQuery(open: () => void) {
  const route = useRoute();
  const router = useRouter();

  onMounted(() => {
    if (!route.query.new) return;
    open();
    router.replace({ path: route.path });
  });
}
