import { ref } from 'vue';
import type { Transaction } from '@/shared/types/Transaction';

export type Scope = 'all' | 'mine' | 'spaces';

export const SCOPE_OPTIONS: { value: Scope; label: string }[] = [
  { value: 'all', label: 'Todo' },
  { value: 'mine', label: 'Personal' },
  { value: 'spaces', label: 'Espacios' }
];

const KEY = 'scope-default';

function readDefault(): Scope {
  try {
    const stored = localStorage.getItem(KEY);
    return SCOPE_OPTIONS.find(o => o.value === stored)?.value ?? 'all';
  } catch {
    return 'all';
  }
}

// Compartido entre pantallas: el filtro elegido en una se mantiene en las demás.
const defaultScope = ref<Scope>(readDefault());
const scope = ref<Scope>(defaultScope.value);
const scopeSpace = ref('');

export function useScope() {
  function setDefault(value: Scope) {
    try {
      localStorage.setItem(KEY, value);
    } catch {
      // sin almacenamiento disponible: el valor solo dura la sesión
    }
    defaultScope.value = value;
    scope.value = value;
    scopeSpace.value = '';
  }

  function apply(list: Transaction[], hasSpaceMoves: boolean): Transaction[] {
    if (scope.value === 'all' || !hasSpaceMoves) return list;
    if (scope.value === 'mine') return list.filter(t => !t.spaceId);
    return list.filter(t => !!t.spaceId && (!scopeSpace.value || t.spaceId === scopeSpace.value));
  }

  return { scope, scopeSpace, defaultScope, setDefault, apply };
}
