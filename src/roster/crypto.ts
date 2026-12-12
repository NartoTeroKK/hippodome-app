/**
 * Encrypted roster shipped in the bundle (AES-256-GCM, PBKDF2-SHA256).
 *
 * Only ciphertext is public. The password is entered once on the device and is
 * never stored; the decrypted entries then live in OPFS like before.
 */
import { validateRoster, type RosterEntry } from './roster';

export type EncryptedRoster = {
  v: 1;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
};

const AAD = new TextEncoder().encode('hippodome-roster-v1');
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const toBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

const fromBase64 = (value: string): Uint8Array<ArrayBuffer> => {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
};

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function decryptRoster(
  payload: EncryptedRoster,
  password: string,
): Promise<RosterEntry[]> {
  if (payload.v !== 1 || payload.kdf !== 'PBKDF2-SHA256') {
    throw new Error('formato roster non supportato');
  }
  const key = await deriveKey(password, fromBase64(payload.salt), payload.iterations);
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(payload.iv), additionalData: AAD },
      key,
      fromBase64(payload.ciphertext),
    );
  } catch {
    throw new Error('password errata o roster danneggiato');
  }
  const parsed = JSON.parse(decoder.decode(plain)) as unknown;
  const { entries, errors } = validateRoster(parsed);
  if (errors.length) throw new Error(errors.join('; '));
  return entries;
}

/** Used by tests; production encryption happens in scripts/encrypt-roster.mjs. */
export async function encryptRoster(
  roster: unknown,
  password: string,
  iterations = 600_000,
): Promise<EncryptedRoster> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, iterations);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: AAD },
    key,
    encoder.encode(JSON.stringify(roster)),
  );
  return {
    v: 1,
    kdf: 'PBKDF2-SHA256',
    iterations,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(ciphertext)),
  };
}
