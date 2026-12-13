import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { runCli } from '../main.js';
import { Book } from '../src/models/Book.js';
import { ERROR_MSG } from '../src/constants/errors.js';
import {
  loadBooks,
  saveBooks,
  StorageError,
} from '../src/services/storageServices.js';

function createMemoryStorage(initialBooks = []) {
  let db = initialBooks.map((b) => new Book(b));
  return {
    loadBooks: async () => db.map((b) => new Book(b)),
    saveBooks: async (books) => {
      db = books.map((b) => new Book(b));
    },
  };
}

async function runSession(lines, storage) {
  const input = new PassThrough();
  const output = new PassThrough();
  let captured = '';

  output.on('data', (chunk) => {
    captured += chunk.toString('utf-8');
  });

  const cliPromise = runCli({ input, output, storage });

  for (const line of lines) {
    input.write(`${line}\n`);
  }
  input.end();

  const exitCode = await cliPromise;
  return { exitCode, output: captured };
}

describe('CLI Interativa (main.js / runCli)', () => {
  it('deve executar uma sessão completa com ADD, SHOW, EDIT, DEL e QUIT', async () => {
    const storage = createMemoryStorage();
    const { exitCode, output } = await runSession(
      [
        '',
        'ADD Duna',
        'Frank Herbert',
        'Aleph',
        '680',
        '2026',
        '1965',
        'SHOW',
        'FILTER 2026',
        'FILTER frank herbert',
        'EDIT Duna',
        '',
        '',
        '-',
        '',
        '',
        '',
        'INFO Duna',
        'DEL Duna',
        'QUIT',
      ],
      storage
    );

    assert.equal(exitCode, 0);
    assert.ok(output.includes('openlib> '));
    assert.ok(output.includes('Livro cadastrado.'));
    assert.ok(output.includes('Livros encontrados para "2026":'));
    assert.ok(output.includes('Livros encontrados para "frank herbert":'));
    assert.ok(output.includes('Livro atualizado.'));
    assert.ok(output.includes('Título: Duna'));
    assert.ok(output.includes('Livro "Duna" removido.'));
  });

  it('deve reportar erros de sintaxe do parser sem encerrar o REPL', async () => {
    const storage = createMemoryStorage();
    const { exitCode, output } = await runSession(
      ['SHOW Duna, , Aleph', 'QUIT'],
      storage
    );

    assert.equal(exitCode, 0);
    assert.ok(output.includes(ERROR_MSG.EMPTY_ARG_IN_LIST));
  });

  it('deve retornar exitCode 1 e exibir mensagem quando ocorrer StorageError', async () => {
    const failingStorage = {
      loadBooks: async () => {
        throw new StorageError(ERROR_MSG.STORAGE_READ_FAIL);
      },
      saveBooks: async () => {},
    };

    const { exitCode, output } = await runSession(['SHOW'], failingStorage);

    assert.equal(exitCode, 1);
    assert.ok(output.includes(ERROR_MSG.STORAGE_READ_FAIL));
  });

  it('deve persistir livros em arquivo JSON entre sessões separadas da CLI', async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'openlib-e2e-'));
    const filePath = path.join(tempDir, 'books.json');
    const diskStorage = {
      loadBooks: () => loadBooks(filePath),
      saveBooks: (books) => saveBooks(books, filePath),
    };

    try {
      const firstSession = await runSession(
        ['ADD Duna', 'Frank Herbert', 'Aleph', '', '2026', '', 'QUIT'],
        diskStorage
      );
      assert.equal(firstSession.exitCode, 0);
      assert.ok(firstSession.output.includes('Livro cadastrado.'));

      const secondSession = await runSession(
        ['SHOW', 'INFO Duna', 'QUIT'],
        diskStorage
      );
      assert.equal(secondSession.exitCode, 0);
      assert.ok(secondSession.output.includes('Duna'));
      assert.ok(secondSession.output.includes('Frank Herbert'));
      assert.ok(secondSession.output.includes('Editora: Aleph'));
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });
});
