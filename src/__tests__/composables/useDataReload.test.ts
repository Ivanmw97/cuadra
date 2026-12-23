import { describe, it, expect, vi } from 'vitest';
import { registerDataReload, reloadData } from '../../composables/useDataReload';

describe('recarga de datos', () => {
  it('sin nadie registrado no hace nada ni falla', async () => {
    await expect(reloadData()).resolves.toBeUndefined();
  });

  it('ejecuta lo que registró la app', async () => {
    const run = vi.fn().mockResolvedValue(undefined);
    registerDataReload(run);

    await reloadData();

    expect(run).toHaveBeenCalledTimes(1);
  });
});
