// Quien cablea los stores (la app) registra aquí cómo recargarlos; las funciones lo piden sin depender de ella.
let reload: () => Promise<void> = async () => undefined;

export function registerDataReload(run: () => Promise<void>) {
  reload = run;
}

export function reloadData(): Promise<void> {
  return reload();
}
