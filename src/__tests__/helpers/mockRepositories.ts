import { vi } from 'vitest';

export const repoMock = vi.hoisted(() => ({ repos: null as unknown }));

export function mockRepositoriesModule() {
  return { getRepositories: () => repoMock.repos };
}
