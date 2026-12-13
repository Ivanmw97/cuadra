import { describe, it, expect } from 'vitest';
import { errorMessage } from '../../lib/errors';

describe('errorMessage', () => {
  it('translates known Firebase codes', () => {
    expect(errorMessage({ code: 'auth/invalid-credential' })).toBe('Correo o contraseña incorrectos.');
  });

  it('falls back to the error message for unknown codes', () => {
    expect(errorMessage(Object.assign(new Error('custom'), { code: 'unknown/code' }))).toBe('custom');
  });

  it('returns an empty string for non-errors', () => {
    expect(errorMessage('nope')).toBe('');
    expect(errorMessage(null)).toBe('');
  });
});
