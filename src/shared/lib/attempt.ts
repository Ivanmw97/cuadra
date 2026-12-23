import { errorMessage } from './errors';

// Convierte un fallo en un mensaje que la UI muestra, en vez de dejar la promesa rota.
export async function attempt<T>(setError: (message: string) => void, fallback: string, work: () => Promise<T>): Promise<T | undefined> {
  setError('');
  try {
    return await work();
  } catch (error) {
    setError(errorMessage(error) || fallback);
    return undefined;
  }
}
