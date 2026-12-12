#!/usr/bin/env node
/**
 * Encrypts a plaintext roster JSON for shipping in the public bundle.
 *
 * Usage: node scripts/encrypt-roster.mjs <plain.json> <out.json> <password>
 *
 * Output: AES-256-GCM, key = PBKDF2-SHA256(password, salt, 600000), tag appended
 * to the ciphertext (the WebCrypto layout). The plaintext file must stay local.
 */
import { createCipheriv, pbkdf2Sync, randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const [, , input, output, password] = process.argv;
if (!input || !output || !password) {
  console.error('usage: node scripts/encrypt-roster.mjs <plain.json> <out.json> <password>');
  process.exit(1);
}

const iterations = 600_000;
const salt = randomBytes(16);
const iv = randomBytes(12);
const key = pbkdf2Sync(password, salt, iterations, 32, 'sha256');

const cipher = createCipheriv('aes-256-gcm', key, iv);
cipher.setAAD(Buffer.from('hippodome-roster-v1'));
const plaintext = await readFile(input);
const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);

const b64 = (buffer) => buffer.toString('base64');
const payload = {
  v: 1,
  kdf: 'PBKDF2-SHA256',
  iterations,
  salt: b64(salt),
  iv: b64(iv),
  ciphertext: b64(ciphertext),
};

await writeFile(output, JSON.stringify(payload, null, 2) + '\n');
console.log(`wrote ${output} (${ciphertext.length} bytes ciphertext)`);
