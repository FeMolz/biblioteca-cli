import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Chalk } from 'chalk';
import { createTheme } from '../src/cli/theme.js';

describe('Tema de cores da CLI (theme)', () => {
  it('deve aplicar códigos ANSI quando nível de cor estiver ativo', () => {
    const theme = createTheme(new Chalk({ level: 1 }));

    const promptText = theme.prompt('openlib> ');
    const successText = theme.success('Livro cadastrado.');
    const errorText = theme.error('Erro');
    const warningText = theme.warning('Aviso');

    assert.notEqual(promptText, 'openlib> ');
    assert.ok(promptText.includes('\x1b['));
    assert.ok(successText.includes('\x1b['));
    assert.ok(errorText.includes('\x1b['));
    assert.ok(warningText.includes('\x1b['));
  });

  it('deve manter texto limpo quando nível de cor for 0', () => {
    const theme = createTheme(new Chalk({ level: 0 }));

    assert.equal(theme.prompt('openlib> '), 'openlib> ');
    assert.equal(theme.success('Livro cadastrado.'), 'Livro cadastrado.');
    assert.equal(theme.error('Erro'), 'Erro');
    assert.equal(theme.warning('Aviso'), 'Aviso');
  });
});
