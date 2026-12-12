#!/usr/bin/env node
/**
 * Encrypts tools/love.private.json with a password and writes the result into
 * public/index.html (the <script id="love-vault"> block).
 *
 *   node tools/make-vault.mjs "your-password"
 *   (or)  LOVE_PASSWORD="your-password" node tools/make-vault.mjs
 *
 * AES-256-GCM, key from PBKDF2-SHA256. The page can only be opened with the
 * password; without it the HTML contains nothing but unreadable ciphertext.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pbkdf2Sync, randomBytes, createCipheriv, webcrypto } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(root, 'tools', 'love.private.json');
const HTML = path.join(root, 'public', 'index.html');
const ITER = 250000;

const password = process.argv[2] || process.env.LOVE_PASSWORD;
if (!password) {
  console.error('Usage: node tools/make-vault.mjs "your-password"');
  process.exit(1);
}

let plain;
try {
  plain = JSON.stringify(JSON.parse(readFileSync(DATA, 'utf8')));
} catch (e) {
  console.error(`Could not read ${DATA}\nCopy tools/love.example.json to tools/love.private.json and fill it in.`);
  process.exit(1);
}

const salt = randomBytes(16);
const iv = randomBytes(12);
const key = pbkdf2Sync(password, salt, ITER, 32, 'sha256');
const cipher = createCipheriv('aes-256-gcm', key, iv);
const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
const ct = Buffer.concat([body, cipher.getAuthTag()]); // WebCrypto expects ciphertext + tag together

const vault = { v: 1, iter: ITER, salt: salt.toString('base64'), iv: iv.toString('base64'), ct: ct.toString('base64') };

// self-test with the same API the browser uses
const subtle = webcrypto.subtle;
const baseKey = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
const aes = await subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
const back = new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv }, aes, ct));
if (back !== plain) { console.error('Self-test failed.'); process.exit(1); }

const html = readFileSync(HTML, 'utf8');
const re = /(<script id="love-vault" type="application\/json">)[\s\S]*?(<\/script>)/;
if (!re.test(html)) { console.error('love-vault block not found in public/index.html'); process.exit(1); }
writeFileSync(HTML, html.replace(re, `$1${JSON.stringify(vault)}$2`));

console.log('✔ Details encrypted and written to public/index.html');
console.log('  Now commit and push public/index.html.');
