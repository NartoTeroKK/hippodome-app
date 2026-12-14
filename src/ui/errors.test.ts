import { describe, expect, it } from 'vitest';
import { uiErrorMessage } from './errors';

describe('uiErrorMessage', () => {
  it('maps storage/worker failures to Italian', () => {
    expect(uiErrorMessage(new Error('storage timeout: init'))).toMatch(/non ha risposto/);
    expect(uiErrorMessage(new Error('storage worker: boom'))).toMatch(/Archivio locale/);
    expect(uiErrorMessage(new Error('NoModificationAllowedError: locked'))).toMatch(/altre schede/);
    expect(uiErrorMessage(new Error('QuotaExceededError: quota'))).toMatch(/Spazio locale/);
    expect(uiErrorMessage(new Error('invalid import: x'))).toMatch(/import non validi/);
    expect(uiErrorMessage(new Error('roster locked: imports exist'))).toMatch(/bloccato/);
  });

  it('keeps already-Italian domain reasons', () => {
    expect(uiErrorMessage(new Error('Foto verticale: ruota la foto'))).toMatch(/Foto verticale/);
    expect(uiErrorMessage(new Error('password errata o roster danneggiato'))).toMatch(/password errata/);
  });

  it('falls back for unknown errors', () => {
    expect(uiErrorMessage(new Error('boom'))).toMatch(/Si è verificato/);
  });
});
