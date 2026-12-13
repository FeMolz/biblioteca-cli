import { Chalk } from 'chalk';

/**
 * Cria funções de estilização para a CLI usando chalk.
 * Por padrão respeita a detecção automática de suporte a cores do terminal.
 */
export function createTheme(chalkInstance = new Chalk()) {
  return Object.freeze({
    prompt: (text) => chalkInstance.cyan.bold(text),
    fieldPrompt: (text) => chalkInstance.cyan(text),
    success: (text) => chalkInstance.green(text),
    warning: (text) => chalkInstance.yellow(text),
    error: (text) => chalkInstance.red(text),
    tableHeader: (text) => chalkInstance.bold.cyan(text),
    label: (text) => chalkInstance.bold.cyan(text),
    command: (text) => chalkInstance.bold.green(text),
    muted: (text) => chalkInstance.dim(text),
  });
}

export const defaultTheme = createTheme();
