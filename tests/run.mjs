// Bundles each test file with esbuild, then runs them in parallel with node's own runner.
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { readdirSync, rmSync } from 'node:fs';

const outdir = 'node_modules/.tmp/tests';
const filter = process.argv[2] ?? '';
const files = readdirSync('tests').filter(f => f.endsWith('.test.mjs') && f.includes(filter));
rmSync(outdir, { recursive: true, force: true });
await build({
  entryPoints: files.map(f => `tests/${f}`),
  bundle: true,
  platform: 'node',
  format: 'esm',
  outdir,
  outExtension: { '.js': '.mjs' },
  external: ['fake-indexeddb', 'vite'],
  logLevel: 'error'
});
const { status } = spawnSync(process.execPath, ['--test', ...files.map(f => `${outdir}/${f}`)], { stdio: 'inherit' });
process.exit(status ?? 1);
