import { describe, expect, it } from 'vitest';
import { decryptRoster, encryptRoster } from './crypto';

const matches = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel'];
const roster = {
  employees: matches.map((match, index) => ({
    id: `e${index + 1}`,
    name: `Person ${index + 1}`,
    match,
    weeklyHours: 40,
  })),
};

describe('encrypted roster', () => {
  it('round-trips with the correct password', async () => {
    const blob = await encryptRoster(roster, 'correct horse', 1000);
    expect(blob.v).toBe(1);
    const entries = await decryptRoster(blob, 'correct horse');
    expect(entries).toHaveLength(8);
    expect(entries[3].match).toBe('delta');
  });

  it('rejects a wrong password', async () => {
    const blob = await encryptRoster(roster, 'right', 1000);
    await expect(decryptRoster(blob, 'wrong')).rejects.toThrow('password errata');
  });

  it('rejects tampered ciphertext', async () => {
    const blob = await encryptRoster(roster, 'right', 1000);
    const bytes = atob(blob.ciphertext).split('');
    bytes[0] = String.fromCharCode(bytes[0].charCodeAt(0) ^ 1);
    await expect(decryptRoster({ ...blob, ciphertext: btoa(bytes.join('')) }, 'right')).rejects.toThrow();
  });

  it('rejects an unsupported format', async () => {
    await expect(
      decryptRoster({ v: 2 as 1, kdf: 'PBKDF2-SHA256', iterations: 1, salt: '', iv: '', ciphertext: '' }, 'x'),
    ).rejects.toThrow('formato roster non supportato');
  });
});
