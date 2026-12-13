import { getRepositories } from '../repositories';
import type { Repository } from '../repositories/types';

// Vacía todas las colecciones personales (cuenta o invitado). Los espacios compartidos no se tocan: pertenecen a varias personas.
export async function wipePersonalData() {
  const repos = getRepositories();
  if (!repos) throw new Error('No hay sesión activa');
  for (const repo of Object.values(repos) as Repository<{ id?: string }>[]) {
    const items = await repo.list();
    await Promise.all(items.map(item => repo.remove(item.id as string)));
  }
}
