import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { inject } from 'postject';

const SENTINEL_FUSE = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function findWindowsSigntool() {
  try {
    const out = execFileSync('where.exe', ['signtool.exe'], {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const first = out.split(/\r?\n/).find((line) => line.trim());
    if (first && existsSync(first.trim())) {
      return first.trim();
    }
  } catch {
    // Segue para busca nos diretórios padrão do Windows SDK.
  }

  const programFilesX86 =
    process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const kitsBinDir = path.join(programFilesX86, 'Windows Kits', '10', 'bin');

  if (!existsSync(kitsBinDir)) {
    return null;
  }

  const arch = process.arch === 'arm64' ? 'arm64' : 'x64';
  const versions = readdirSync(kitsBinDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .reverse();

  for (const version of versions) {
    const candidate = path.join(kitsBinDir, version, arch, 'signtool.exe');
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  return null;
}

function removeOriginalSignature(binaryPath, { requireUnsign }) {
  if (process.platform === 'win32') {
    const signtool = findWindowsSigntool();
    if (!signtool) {
      if (requireUnsign) {
        throw new Error(
          'signtool.exe não encontrado para remover a assinatura original do Node.'
        );
      }
      console.warn(
        'Aviso: signtool.exe não encontrado; seguindo sem remover a assinatura original do Node (ok para teste local).'
      );
      return;
    }

    execFileSync(signtool, ['remove', '/s', binaryPath], { stdio: 'inherit' });
    return;
  }

  if (process.platform === 'darwin') {
    execFileSync('codesign', ['--remove-signature', binaryPath], {
      stdio: 'inherit',
    });
  }
}

async function buildSea() {
  const requireUnsign = process.argv.includes('--require-unsign');
  const seaConfigPath = path.join(ROOT_DIR, 'sea-config.json');
  const seaConfig = JSON.parse(readFileSync(seaConfigPath, 'utf-8'));

  const bundlePath = path.resolve(ROOT_DIR, seaConfig.main);
  const blobPath = path.resolve(ROOT_DIR, seaConfig.output);
  const distDir = path.dirname(bundlePath);
  const binaryName = process.platform === 'win32' ? 'openlib.exe' : 'openlib';
  const outputBinary = path.join(distDir, binaryName);

  mkdirSync(distDir, { recursive: true });
  mkdirSync(path.dirname(blobPath), { recursive: true });

  console.log('1/5 Gerando bundle CJS com esbuild...');
  await esbuild.build({
    entryPoints: [path.join(ROOT_DIR, 'main.js')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: bundlePath,
    logOverride: { 'empty-import-meta': 'silent' },
  });

  console.log('2/5 Gerando blob SEA...');
  execFileSync(
    process.execPath,
    ['--experimental-sea-config', seaConfigPath],
    { cwd: ROOT_DIR, stdio: 'inherit' }
  );

  console.log(`3/5 Copiando binário do Node para ${path.relative(ROOT_DIR, outputBinary)}...`);
  copyFileSync(process.execPath, outputBinary);

  console.log('4/5 Ajustando assinatura e injetando NODE_SEA_BLOB...');
  removeOriginalSignature(outputBinary, { requireUnsign });

  const blobData = readFileSync(blobPath);
  await inject(outputBinary, 'NODE_SEA_BLOB', blobData, {
    sentinelFuse: SENTINEL_FUSE,
    ...(process.platform === 'darwin' ? { machoSegmentName: 'NODE_SEA' } : {}),
  });

  if (process.platform === 'darwin') {
    console.log('5/5 Aplicando assinatura ad-hoc no macOS...');
    execFileSync('codesign', ['--sign', '-', outputBinary], {
      stdio: 'inherit',
    });
  } else if (process.platform !== 'win32') {
    chmodSync(outputBinary, 0o755);
  }

  console.log(`Build concluído: ${path.relative(ROOT_DIR, outputBinary)}`);
}

buildSea().catch((error) => {
  console.error(error?.message || error);
  process.exitCode = 1;
});
