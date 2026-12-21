import chalkAnimation from 'chalk-animation';
import figlet from 'figlet';
import standardFont from 'figlet/importable-fonts/Standard.js';
import { createSpinner } from 'nanospinner';
import { defaultTheme } from './theme.js';

const DEFAULT_FONT = 'Standard';
let isFontRegistered = false;

function ensureBannerFont() {
  if (isFontRegistered) {
    return;
  }

  figlet.parseFont(DEFAULT_FONT, standardFont);
  isFontRegistered = true;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Gera o banner ASCII da CLI usando figlet (fonte embutida para compatibilidade com SEA)
 * e aplica gradiente de cores fade com gradient-string.
 */
export function renderBanner(text = 'OPENLIB', theme = defaultTheme) {
  try {
    ensureBannerFont();
    const ascii = figlet.textSync(text, {
      font: DEFAULT_FONT,
      horizontalLayout: 'default',
    });
    return theme.banner(ascii);
  } catch {
    return theme.fade(text);
  }
}

/**
 * Executa uma animação breve de texto colorido com chalk-animation.
 * Em terminais não interativos (pipes/testes), não executa animação nem atrasa o fluxo.
 */
export async function playTextAnimation(
  text,
  {
    effect = 'rainbow',
    durationMs = 1000,
    speed = 1.5,
    interactive = false,
    logger,
    animationLib = chalkAnimation,
    fallbackFormatter = (value) => value,
    stopOutput,
  } = {}
) {
  if (!interactive) {
    return false;
  }

  const factory = animationLib?.[effect] ?? animationLib?.rainbow;
  if (typeof factory !== 'function') {
    logger?.log(fallbackFormatter(text));
    return false;
  }

  const animation = factory(text, speed);
  try {
    await sleep(durationMs);
  } finally {
    animation.stop();
  }

  if (typeof stopOutput === 'string') {
    logger?.log(stopOutput);
  }

  return true;
}

/**
 * Executa uma tarefa assíncrona exibindo spinner de carregamento (nanospinner)
 * apenas quando o terminal for interativo.
 */
export async function withSpinner(
  text,
  task,
  {
    interactive = false,
    color = 'cyan',
    stream = process.stdout,
    minDurationMs = 260,
    successText,
    failText,
    spinnerFactory = createSpinner,
  } = {}
) {
  if (!interactive) {
    return task();
  }

  const spinner = spinnerFactory(text, { color, stream }).start();
  const startedAt = Date.now();

  try {
    const result = await task();
    const elapsed = Date.now() - startedAt;
    if (minDurationMs > elapsed) {
      await sleep(minDurationMs - elapsed);
    }

    if (successText) {
      spinner.success({ text: successText });
    } else {
      spinner.stop();
    }

    return result;
  } catch (error) {
    if (failText) {
      spinner.error({ text: failText });
    } else {
      spinner.stop();
    }
    throw error;
  }
}
