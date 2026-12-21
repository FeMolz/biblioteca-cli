import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { Chalk } from 'chalk';
import { createTheme } from '../src/cli/theme.js';
import {
  playTextAnimation,
  renderBanner,
  withSpinner,
} from '../src/cli/effects.js';
import {
  confirmAction,
  runInteractiveMenu,
} from '../src/cli/interactive.js';
import { executeCommand } from '../src/controllers/bookController.js';
import { Book } from '../src/models/Book.js';

describe('Efeitos visuais da CLI (effects)', () => {
  it('deve renderizar banner ASCII com figlet e fade sem depender de arquivos externos', () => {
    const plainTheme = createTheme(new Chalk({ level: 0 }));
    const plainBanner = renderBanner('OPENLIB', plainTheme);

    assert.ok(plainBanner.includes('\n'));
    assert.ok(plainBanner.includes('___'));

    const colorBanner = execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        "import { renderBanner } from './src/cli/effects.js'; console.log(renderBanner('OPENLIB'));",
      ],
      {
        env: { ...process.env, FORCE_COLOR: '3' },
        encoding: 'utf-8',
      }
    );

    assert.ok(colorBanner.includes('\x1b[38;2;'));
  });

  it('não deve executar animação quando terminal não for interativo', async () => {
    let called = false;
    const animationLib = {
      rainbow: () => {
        called = true;
        return { stop: () => {} };
      },
    };

    const ran = await playTextAnimation('OPENLIB', {
      interactive: false,
      durationMs: 10,
      animationLib,
    });

    assert.equal(ran, false);
    assert.equal(called, false);
  });

  it('deve iniciar e parar chalk-animation corretamente no modo interativo', async () => {
    const events = [];
    const animationLib = {
      rainbow: (text, speed) => {
        events.push(`start:${text}:${speed}`);
        return {
          stop: () => {
            events.push('stop');
          },
        };
      },
    };

    const ran = await playTextAnimation('Bem-vindo', {
      interactive: true,
      durationMs: 5,
      speed: 2,
      animationLib,
    });

    assert.equal(ran, true);
    assert.deepEqual(events, ['start:Bem-vindo:2', 'stop']);
  });

  it('deve ignorar nanospinner quando não interativo', async () => {
    let spinnerCalled = false;
    const result = await withSpinner(
      'Carregando...',
      async () => 'ok',
      {
        interactive: false,
        spinnerFactory: () => {
          spinnerCalled = true;
        },
      }
    );

    assert.equal(result, 'ok');
    assert.equal(spinnerCalled, false);
  });

  it('deve executar nanospinner com start/stop e success/error no modo interativo', async () => {
    const events = [];
    const spinnerFactory = (text) => ({
      start() {
        events.push(`start:${text}`);
        return this;
      },
      stop() {
        events.push('stop');
      },
      success({ text: msg }) {
        events.push(`success:${msg}`);
      },
      error({ text: msg }) {
        events.push(`error:${msg}`);
      },
    });

    const ok = await withSpinner('Carregando...', async () => 42, {
      interactive: true,
      minDurationMs: 0,
      spinnerFactory,
    });
    assert.equal(ok, 42);
    assert.deepEqual(events, ['start:Carregando...', 'stop']);

    events.length = 0;
    await withSpinner('Salvando...', async () => true, {
      interactive: true,
      minDurationMs: 0,
      successText: 'Salvo!',
      spinnerFactory,
    });
    assert.deepEqual(events, ['start:Salvando...', 'success:Salvo!']);

    events.length = 0;
    await assert.rejects(
      () =>
        withSpinner(
          'Falhando...',
          async () => {
            throw new Error('boom');
          },
          {
            interactive: true,
            minDurationMs: 0,
            failText: 'Erro!',
            spinnerFactory,
          }
        ),
      /boom/
    );
    assert.deepEqual(events, ['start:Falhando...', 'error:Erro!']);
  });
});

describe('Modo interativo com inquirer (interactive)', () => {
  it('confirmAction deve retornar resposta booleana e tratar cancelamento', async () => {
    const yes = await confirmAction('Remover?', {
      promptFn: async () => ({ confirmed: true }),
    });
    assert.equal(yes, true);

    const aborted = await confirmAction('Remover?', {
      promptFn: async () => {
        const err = new Error('User aborted');
        err.name = 'ExitPromptError';
        throw err;
      },
    });
    assert.equal(aborted, false);
  });

  it('runInteractiveMenu deve executar ADD, SHOW e DEL usando executeCommand', async () => {
    let db = [];
    const storage = {
      loadBooks: async () => db.map((b) => new Book(b)),
      saveBooks: async (books) => {
        db = books.map((b) => new Book(b));
      },
    };
    const logs = [];
    const theme = createTheme(new Chalk({ level: 0 }));
    const logger = {
      log: (msg) => logs.push(msg),
      error: (msg) => logs.push(msg),
      clear: () => {},
    };

    const queue = [
      { action: 'ADD' },
      {
        titulo: 'Duna',
        autor: 'Frank Herbert',
        editora: 'Aleph',
        paginas: '680',
        anoLeitura: '2026',
        dataLancamento: '1965',
      },
      { action: 'SHOW' },
      { action: 'DEL' },
      { selectedTitles: ['Duna'] },
      { confirmed: true },
      { action: 'REPL' },
    ];

    const outcome = await runInteractiveMenu({
      storage,
      logger,
      theme,
      ui: { withSpinner: (_, task) => task() },
      executeCommand,
      promptFn: async () => queue.shift(),
    });

    assert.equal(outcome, 'REPL');
    assert.equal(db.length, 0);
    assert.ok(logs.some((line) => line.includes('Livro cadastrado.')));
    assert.ok(logs.some((line) => line.includes('Duna')));
    assert.ok(logs.some((line) => line.includes('Livro "Duna" removido.')));
  });
});
