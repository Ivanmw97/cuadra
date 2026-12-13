import { reactive } from 'vue';

export type ToastKind = 'success' | 'error';

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

const toasts = reactive<Toast[]>([]);
let nextId = 1;

function dismiss(id: number) {
  const index = toasts.findIndex(t => t.id === id);
  if (index !== -1) toasts.splice(index, 1);
}

function show(message: string, kind: ToastKind = 'success') {
  const id = nextId++;
  toasts.push({ id, kind, message });
  setTimeout(() => dismiss(id), kind === 'error' ? 6000 : 3500);
}

export function useToast() {
  return {
    toasts,
    dismiss,
    success: (message: string) => show(message, 'success'),
    error: (message: string) => show(message, 'error')
  };
}
