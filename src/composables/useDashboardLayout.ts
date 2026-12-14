import { ref } from 'vue';

export const MAIN_BLOCKS = [
  { id: 'saldo', label: 'Saldo y gráfica' },
  { id: 'kpis', label: 'Ingresos, gastos y ahorro' },
  { id: 'gasto', label: 'Gasto por categoría y presupuestos' },
  { id: 'proximos', label: 'Próximos 14 días' },
  { id: 'tarjetas', label: 'Cargos de tarjeta' },
  { id: 'movimientos', label: 'Últimos movimientos' }
] as const;

export const SIDE_BLOCKS = [
  { id: 'cuentas', label: 'Mis cuentas' },
  { id: 'metas', label: 'Metas de ahorro' },
  { id: 'deudas', label: 'Deudas' },
  { id: 'espacios', label: 'Espacios compartidos' }
] as const;

const STORAGE_KEY = 'dashboard-layout';
const DEFAULT_ORDER: string[] = [...MAIN_BLOCKS, ...SIDE_BLOCKS].map(b => b.id);

interface Layout {
  order: string[];
  hidden: string[];
}

function read(): Layout {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Layout> | null;
    const order = (stored?.order ?? []).filter(id => DEFAULT_ORDER.includes(id));
    return {
      order: [...order, ...DEFAULT_ORDER.filter(id => !order.includes(id))],
      hidden: (stored?.hidden ?? []).filter(id => DEFAULT_ORDER.includes(id))
    };
  } catch {
    return { order: [...DEFAULT_ORDER], hidden: [] };
  }
}

const layout = ref<Layout>(read());

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layout.value));
  } catch {
    // Sin almacenamiento la disposición solo vive durante la sesión.
  }
}

export function useDashboardLayout() {
  const orderOf = (id: string) => layout.value.order.indexOf(id) + 1;
  const isVisible = (id: string) => !layout.value.hidden.includes(id);

  function toggle(id: string) {
    layout.value.hidden = isVisible(id) ? [...layout.value.hidden, id] : layout.value.hidden.filter(h => h !== id);
    save();
  }

  // Se mueve solo entre los bloques del mismo grupo: la columna lateral tiene su propio orden.
  function move(id: string, delta: -1 | 1, group: readonly { id: string }[]) {
    const ids = layout.value.order.filter(o => group.some(g => g.id === o));
    const from = ids.indexOf(id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= ids.length) return;
    const swapWith = ids[to];
    const next = [...layout.value.order];
    const a = next.indexOf(id);
    const b = next.indexOf(swapWith);
    [next[a], next[b]] = [next[b], next[a]];
    layout.value.order = next;
    save();
  }

  function reset() {
    layout.value = { order: [...DEFAULT_ORDER], hidden: [] };
    save();
  }

  return { layout, orderOf, isVisible, toggle, move, reset };
}
