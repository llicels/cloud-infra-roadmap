import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const root = path.join(__dirname, '..');
const out = path.join(root, 'dist');
const files = [
  'index.html',
  'style.css',
  'script.js',
  'passkey.js',
  '_headers',
  'favicon.png',
  'data/roadmap.js',
  'data/progress.js'
];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const file of files) {
  const destination = path.join(out, file);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join(root, file), destination);
}
for (const file of files.filter(file => file !== '_headers')) {
  const destination = path.join(out, 'tracker', file);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join(root, file), destination);
}
console.log(`Public site assets copied to ${path.relative(root, out)} (${files.length} files).`);

// Workers Builds uses the default Wrangler command after this build step.
if (process.env.WORKERS_CI === '1') {
  fs.copyFileSync(path.join(root, 'wrangler.worker.jsonc'), path.join(root, 'wrangler.jsonc'));
}
