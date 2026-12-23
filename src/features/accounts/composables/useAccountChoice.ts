import { computed, ref, watch } from 'vue';
import { useAccountStore } from '../store/accounts';

const KEY = 'last-account';

function readLast() {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

// Cuenta elegida en los formularios: recuerda la última usada y solo se ofrece si hay más de una.
export function useAccountChoice() {
  const accounts = useAccountStore();
  const options = computed(() => accounts.active.map(a => ({ value: a.id, label: a.name })));
  const visible = computed(() => accounts.active.length > 1);
  const accountId = ref('');

  function reset(preferred?: string) {
    const last = readLast();
    const valid = (id?: string) => !!id && accounts.accounts.some(a => a.id === id && !a.archived);
    accountId.value = valid(preferred) ? preferred! : valid(last) ? last : accounts.mainId;
  }

  // Las cuentas llegan después de montar el formulario: se completa en cuanto hay una principal.
  watch(() => accounts.mainId, () => {
    if (!accountId.value) reset();
  }, { immediate: true });

  function remember() {
    try {
      localStorage.setItem(KEY, accountId.value);
    } catch {
      // Sin almacenamiento simplemente no se recuerda.
    }
  }

  // Solo se guarda cuando difiere de la principal, para no marcar movimientos que ya caen ahí por defecto.
  const payload = () => (accountId.value && accountId.value !== accounts.mainId ? { accountId: accountId.value } : {});

  return { accountId, options, visible, reset, remember, payload };
}
