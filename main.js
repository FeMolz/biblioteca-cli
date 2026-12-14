#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseInput } from './src/cli/parser.js';
import { defaultTheme } from './src/cli/theme.js';
import { executeCommand } from './src/controllers/bookController.js';
import { StorageError } from './src/services/storageServices.js';

function createStreamLogger(output) {
  return {
    log: (message = '') => output.write(`${message}\n`),
    error: (message = '') => output.write(`${message}\n`),
    clear: () => output.write('\x1Bc'),
  };
}

function isReadlineTerminatedError(error) {
  return (
    error?.name === 'AbortError' || error?.code === 'ERR_USE_AFTER_CLOSE'
  );
}

/**
 * Cria uma interface de leitura compatível com terminal interativo e streams em lote/pipe.
 */
function createPromptInterface(input, output) {
  const rl = readline.createInterface({
    input,
    output,
    terminal: Boolean(input.isTTY),
  });
  const lineQueue = [];
  let pendingWaiter = null;
  let closed = false;

  rl.on('line', (line) => {
    if (pendingWaiter) {
      const { resolve } = pendingWaiter;
      pendingWaiter = null;
      resolve(line);
      return;
    }

    lineQueue.push(line);
  });

  rl.on('close', () => {
    closed = true;
    if (pendingWaiter) {
      const { reject } = pendingWaiter;
      pendingWaiter = null;
      const err = new Error('Readline interface closed');
      err.code = 'ERR_USE_AFTER_CLOSE';
      reject(err);
    }
  });

  rl.on('SIGINT', () => {
    if (pendingWaiter) {
      const { reject } = pendingWaiter;
      pendingWaiter = null;
      const err = new Error('Operation aborted');
      err.name = 'AbortError';
      reject(err);
      return;
    }

    rl.close();
  });

  return {
    async question(promptText) {
      if (lineQueue.length > 0) {
        output.write(promptText);
        return lineQueue.shift();
      }

      if (closed) {
        const err = new Error('Readline interface closed');
        err.code = 'ERR_USE_AFTER_CLOSE';
        throw err;
      }

      rl.setPrompt(promptText);
      rl.prompt();

      return new Promise((resolve, reject) => {
        pendingWaiter = { resolve, reject };
      });
    },

    close() {
      if (!closed) {
        closed = true;
        rl.close();
      }
    },
  };
}

/**
 * Inicia o loop interativo (REPL) da CLI OPENLIB.
 */
export async function runCli({
  input = process.stdin,
  output = process.stdout,
  storage,
  logger,
  theme = defaultTheme,
} = {}) {
  const activeLogger =
    logger ?? (output === process.stdout ? console : createStreamLogger(output));
  const prompt = createPromptInterface(input, output);

  let isRunning = true;
  let exitCode = 0;

  const quit = () => {
    isRunning = false;
    prompt.close();
  };

  if (input.isTTY && output.isTTY) {
    activeLogger.log(
      `${theme.label('OPENLIB')} ${theme.muted('— Biblioteca Pessoal CLI (digite HELP para ajuda)')}`
    );
  }

  try {
    while (isRunning) {
      let line;
      try {
        line = await prompt.question(theme.prompt('openlib> '));
      } catch (error) {
        if (isReadlineTerminatedError(error)) {
          break;
        }
        throw error;
      }

      try {
        const parsed = parseInput(line);
        if (!parsed) {
          continue;
        }

        if (parsed.error) {
          activeLogger.error(theme.error(parsed.error));
          continue;
        }

        await executeCommand(parsed, {
          rl: prompt,
          quit,
          storage,
          logger: activeLogger,
          theme,
        });
      } catch (error) {
        if (error instanceof StorageError) {
          activeLogger.error(theme.error(error.message));
          exitCode = 1;
          break;
        }

        activeLogger.error(theme.error(error?.message || String(error)));
      }
    }
  } finally {
    prompt.close();
  }

  return exitCode;
}

function isSeaBinary() {
  try {
    const sea = process.getBuiltinModule?.('sea');
    return Boolean(sea?.isSea?.());
  } catch {
    return false;
  }
}

function getCurrentEntryPath() {
  if (typeof __filename === 'string') {
    return __filename;
  }

  if (
    typeof import.meta !== 'undefined' &&
    typeof import.meta.url === 'string'
  ) {
    return fileURLToPath(import.meta.url);
  }

  return null;
}

function isDirectExecution() {
  if (isSeaBinary()) return true;
  if (!process.argv[1]) return false;

  const currentEntryPath = getCurrentEntryPath();
  if (!currentEntryPath) return false;

  try {
    return realpathSync(process.argv[1]) === realpathSync(currentEntryPath);
  } catch {
    return false;
  }
}

if (isDirectExecution()) {
  runCli().then(
    (exitCode) => {
      if (exitCode !== 0) {
        process.exitCode = exitCode;
      }
    },
    (error) => {
      console.error(error?.message || String(error));
      process.exitCode = 1;
    }
  );
}
