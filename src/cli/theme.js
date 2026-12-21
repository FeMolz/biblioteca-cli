import { Chalk } from 'chalk';
import gradient from 'gradient-string';

const BRAND_GRADIENT = gradient(['#38bdf8', '#818cf8', '#c084fc']);
const ACCENT_GRADIENT = gradient(['#22d3ee', '#34d399']);
const FAREWELL_GRADIENT = gradient(['#f472b6', '#c084fc', '#38bdf8']);

/**
 * Cria funções de estilização para a CLI usando chalk e gradient-string.
 * Por padrão respeita a detecção automática de suporte a cores do terminal.
 */
export function createTheme(chalkInstance = new Chalk()) {
  const hasColor = chalkInstance.level > 0;

  const applyGradient = (gradientFn, text, { multiline = false } = {}) => {
    if (!hasColor) {
      return text;
    }

    return multiline ? gradientFn.multiline(text) : gradientFn(text);
  };

  return Object.freeze({
    prompt: (text) => chalkInstance.cyan.bold(text),
    fieldPrompt: (text) => chalkInstance.cyan(text),
    success: (text) => chalkInstance.green(text),
    warning: (text) => chalkInstance.yellow(text),
    error: (text) => chalkInstance.red(text),
    tableHeader: (text) =>
      hasColor
        ? chalkInstance.bold(ACCENT_GRADIENT(text))
        : text,
    label: (text) => chalkInstance.bold.cyan(text),
    command: (text) => chalkInstance.bold.green(text),
    muted: (text) => chalkInstance.dim(text),
    fade: (text) => applyGradient(BRAND_GRADIENT, text),
    fadeAccent: (text) => applyGradient(ACCENT_GRADIENT, text),
    fadeFarewell: (text) => applyGradient(FAREWELL_GRADIENT, text),
    banner: (text) => applyGradient(BRAND_GRADIENT, text, { multiline: true }),
  });
}

export const defaultTheme = createTheme();
