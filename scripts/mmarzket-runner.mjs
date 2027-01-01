#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const [cmd, ...rest] = process.argv.slice(2);

function run(bin, args, opts = {}) {
  const res = spawnSync(bin, args, {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    ...opts,
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

function runCargoCli(cliArgs) {
  const releaseBin = resolve(root, 'target/release/mmarzket' + (process.platform === 'win32' ? '.exe' : ''));
  const debugBin = resolve(root, 'target/debug/mmarzket' + (process.platform === 'win32' ? '.exe' : ''));
  if (existsSync(releaseBin)) {
    run(releaseBin, cliArgs);
  } else if (existsSync(debugBin)) {
    run(debugBin, cliArgs);
  } else {
    run('cargo', ['run', '--bin', 'mmarzket', '--', ...cliArgs]);
  }
}

switch (cmd) {
  case 'refresh':
    runCargoCli(['refresh', ...rest]);
    break;
  case 'research':
    runCargoCli(['research', ...rest]);
    break;
  case 'validate':
    runCargoCli(['validate', ...rest]);
    break;
  case 'preview-update':
    runCargoCli(['preview-update', ...rest]);
    break;
  case 'publish-snapshot':
    runCargoCli(['publish-snapshot', ...rest]);
    break;
  case 'deploy':
    console.log('MMARZKET manual deployment check:');
    runCargoCli(['validate']);
    run('pnpm', ['build:gh-pages']);
    console.log('Build & validation passed. Commit and push approved snapshot to `main` to trigger GitHub Pages deployment.');
    break;
  default:
    console.error(`Unknown MMARZKET command: ${cmd}`);
    process.exit(1);
}
