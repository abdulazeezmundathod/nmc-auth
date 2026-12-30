import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = '.test-dist';
const TSCONFIG_TEST = 'tsconfig.test.json';
const TSC_ENTRY = path.resolve('node_modules', 'typescript', 'bin', 'tsc');

function collectTestFiles(dir) {
  if (!fs.existsSync(dir)) return [];

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTestFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.test.js')) {
      files.push(fullPath);
    }
  }

  return files.sort();
}

function resolveExitCode(error) {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = Number(error.status);
    if (Number.isInteger(status) && status > 0) {
      return status;
    }
  }
  return 1;
}

function run() {
  try {
    // Remove any leftover test build artifacts before compiling.
    fs.rmSync(OUT_DIR, { recursive: true, force: true });

    execFileSync(
      process.execPath,
      [TSC_ENTRY, '-p', TSCONFIG_TEST, '--noEmit', 'false', '--outDir', OUT_DIR],
      { stdio: 'inherit' }
    );

    const testFiles = collectTestFiles(OUT_DIR);
    if (testFiles.length === 0) {
      console.error('No compiled *.test.js files found.');
      process.exitCode = 1;
      return;
    }

    execFileSync(
      process.execPath,
      ['--test', '--test-reporter=spec', ...testFiles],
      { stdio: 'inherit' }
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = resolveExitCode(error);
  } finally {
    fs.rmSync(OUT_DIR, { recursive: true, force: true });
  }
}

run();