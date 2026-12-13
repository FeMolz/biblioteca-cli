import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseInput } from '../src/cli/parser.js';
import { ERROR_MSG } from '../src/constants/errors.js';

describe('Parser da CLI (parseInput)', () => {
  describe('Entradas vazias ou inválidas', () => {
    it('deve retornar null para string vazia', () => {
      assert.equal(parseInput(''), null);
    });

    it('deve retornar null para entrada composta apenas por espaços', () => {
      assert.equal(parseInput('   '), null);
    });

    it('deve retornar null para null e undefined', () => {
      assert.equal(parseInput(null), null);
      assert.equal(parseInput(undefined), null);
    });
  });

  describe('Comandos sem argumentos', () => {
    it('deve converter o comando para maiúsculas e retornar lista de args vazia', () => {
      const resultado = parseInput('help');
      assert.deepEqual(resultado, { command: 'HELP', args: [] });
    });

    it('deve ignorar espaços no início e no final de comandos simples', () => {
      const resultado = parseInput('   quit   ');
      assert.deepEqual(resultado, { command: 'QUIT', args: [] });
    });

    it('deve processar outros comandos sem argumentos como CLEAR', () => {
      const resultado = parseInput('clear');
      assert.deepEqual(resultado, { command: 'CLEAR', args: [] });
    });
  });

  describe('Comandos com argumento único', () => {
    it('deve separar o comando e o argumento único preservando o case do argumento', () => {
      const resultado = parseInput('ADD O Contrato Social');
      assert.deepEqual(resultado, {
        command: 'ADD',
        args: ['O Contrato Social'],
      });
    });

    it('deve lidar corretamente com múltiplos espaços entre o comando e o argumento', () => {
      const resultado = parseInput('INFO     1984');
      assert.deepEqual(resultado, {
        command: 'INFO',
        args: ['1984'],
      });
    });

    it('deve normalizar o nome do comando mesmo quando escrito em minúsculas com argumentos', () => {
      const resultado = parseInput('edit Duna');
      assert.deepEqual(resultado, {
        command: 'EDIT',
        args: ['Duna'],
      });
    });
  });

  describe('Comandos com múltiplos argumentos separados por vírgula', () => {
    it('deve separar múltiplos argumentos e remover espaços excedentes ao redor de cada um', () => {
      const resultado = parseInput('SHOW Duna, Neuromancer, Fundação');
      assert.deepEqual(resultado, {
        command: 'SHOW',
        args: ['Duna', 'Neuromancer', 'Fundação'],
      });
    });

    it('deve processar argumentos com espaços irregulares entre as vírgulas', () => {
      const resultado = parseInput('DEL   Livro 1  ,    Livro 2  , Livro 3   ');
      assert.deepEqual(resultado, {
        command: 'DEL',
        args: ['Livro 1', 'Livro 2', 'Livro 3'],
      });
    });
  });

  describe('Validação de argumentos vazios em listas (EMPTY_ARG_IN_LIST)', () => {
    it('deve retornar erro ao encontrar argumento vazio entre vírgulas', () => {
      const resultado = parseInput('DEL Livro A, , Livro B');
      assert.deepEqual(resultado, {
        error: ERROR_MSG.EMPTY_ARG_IN_LIST,
      });
    });

    it('deve retornar erro quando houver vírgula no final da entrada', () => {
      const resultado = parseInput('SHOW Duna,');
      assert.deepEqual(resultado, {
        error: ERROR_MSG.EMPTY_ARG_IN_LIST,
      });
    });

    it('deve retornar erro quando houver vírgula no início da lista de argumentos', () => {
      const resultado = parseInput('SHOW , Duna');
      assert.deepEqual(resultado, {
        error: ERROR_MSG.EMPTY_ARG_IN_LIST,
      });
    });

    it('deve retornar erro quando houver apenas vírgulas como argumentos', () => {
      const resultado = parseInput('SHOW ,,,');
      assert.deepEqual(resultado, {
        error: ERROR_MSG.EMPTY_ARG_IN_LIST,
      });
    });
  });
});
