import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { Chalk } from 'chalk';
import { createTheme } from '../src/cli/theme.js';

describe('Tema de cores da CLI (theme)', () => {
  it('deve aplicar códigos ANSI quando nível de cor estiver ativo', () => {
    const theme = createTheme(new Chalk({ level: 1 }));

    const promptText = theme.prompt('openlib> ');
    const successText = theme.success('Livro cadastrado.');
    const errorText = theme.error('Erro');
    const warningText = theme.warning('Aviso');
    const tableHeader = theme.tableHeader('Título  Autor');

    assert.notEqual(promptText, 'openlib> ');
    assert.ok(promptText.includes('\x1b['));
    assert.ok(successText.includes('\x1b['));
    assert.ok(errorText.includes('\x1b['));
    assert.ok(warningText.includes('\x1b['));
    assert.ok(tableHeader.includes('\x1b['));
  });

  it('deve aplicar fade com gradient-string quando terminal suportar cores', () => {
    const script = [
      "import { defaultTheme } from './src/cli/theme.js';",
      'const output = {',
      "  fade: defaultTheme.fade('OPENLIB'),",
      "  fadeAccent: defaultTheme.fadeAccent('Comandos disponíveis:'),",
      "  banner: defaultTheme.banner('LINE 1\\nLINE 2'),",
      '};',
      'console.log(JSON.stringify(output));',
    ].join('\n');

    const raw = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      env: { ...process.env, FORCE_COLOR: '3' },
      encoding: 'utf-8',
    });
    const parsed = JSON.parse(raw);

    assert.notEqual(parsed.fade, 'OPENLIB');
    assert.ok(parsed.fade.includes('\x1b[38;2;'));
    assert.ok(parsed.fadeAccent.includes('\x1b[38;2;'));
    assert.ok(parsed.banner.includes('\x1b[38;2;'));
    assert.equal(parsed.banner.split('\n').length, 2);
  });

  it('deve manter texto limpo quando nível de cor for 0', () => {
    const theme = createTheme(new Chalk({ level: 0 }));

    assert.equal(theme.prompt('openlib> '), 'openlib> ');
    assert.equal(theme.success('Livro cadastrado.'), 'Livro cadastrado.');
    assert.equal(theme.error('Erro'), 'Erro');
    assert.equal(theme.warning('Aviso'), 'Aviso');
    assert.equal(theme.tableHeader('Título  Autor'), 'Título  Autor');
    assert.equal(theme.fade('OPENLIB'), 'OPENLIB');
    assert.equal(theme.fadeAccent('Comandos disponíveis:'), 'Comandos disponíveis:');
    assert.equal(theme.banner('LINE 1\nLINE 2'), 'LINE 1\nLINE 2');
  });
});
