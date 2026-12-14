import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Book } from '../src/models/Book.js';
import { ERROR_MSG } from '../src/constants/errors.js';
import {
  loadBooks,
  resolveDataFilePath,
  saveBooks,
  StorageError,
} from '../src/services/storageServices.js';

describe('Persistência de Livros (storageService)', () => {
  const tempDirs = [];

  async function createTempFilePath(filename = 'books.json') {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'openlib-storage-'));
    tempDirs.push(dir);
    return path.join(dir, filename);
  }

  after(async () => {
    await Promise.all(
      tempDirs.map((dir) => fs.rm(dir, { recursive: true, force: true }))
    );
  });

  it('deve salvar, carregar e hidratar um livro no armazenamento', async () => {
    const filePath = await createTempFilePath();
    const livroOriginal = new Book({
      titulo: ' O Contrato Social ',
      autor: 'Rousseau',
      editora: 'Penguin',
      paginas: '184',
      anoLeitura: '2026',
      dataLancamento: '1762',
    });

    await saveBooks([livroOriginal], filePath);
    const livrosCarregados = await loadBooks(filePath);

    assert.equal(livrosCarregados.length, 1);

    const livroRecuperado = livrosCarregados[0];
    assert.ok(livroRecuperado instanceof Book);
    assert.equal(livroRecuperado.id, livroOriginal.id);
    assert.equal(livroRecuperado.titulo, ' O Contrato Social ');
    assert.equal(livroRecuperado.autor, 'Rousseau');
    assert.equal(livroRecuperado.editora, 'Penguin');
    assert.equal(livroRecuperado.paginas, '184');
    assert.equal(livroRecuperado.anoLeitura, '2026');
    assert.equal(livroRecuperado.dataLancamento, '1762');
    assert.equal(livroRecuperado.getNormalized(), 'o contrato social');
    assert.equal(livroRecuperado.isEmpty(), false);
  });

  it('deve criar arquivo JSON vazio automaticamente quando não existir (ENOENT)', async () => {
    const filePath = await createTempFilePath('nested/books.json');

    const books = await loadBooks(filePath);
    assert.deepEqual(books, []);

    const raw = await fs.readFile(filePath, 'utf-8');
    assert.deepEqual(JSON.parse(raw), []);
  });

  it('deve lançar StorageError com STORAGE_READ_FAIL quando o JSON estiver corrompido', async () => {
    const filePath = await createTempFilePath();
    await fs.writeFile(filePath, '{ json invalido', 'utf-8');

    await assert.rejects(
      () => loadBooks(filePath),
      (err) => err instanceof StorageError && err.message === ERROR_MSG.STORAGE_READ_FAIL
    );
  });

  it('deve lançar StorageError quando o conteúdo JSON não for um array de objetos', async () => {
    const filePath = await createTempFilePath();
    await fs.writeFile(filePath, JSON.stringify({ titulo: 'Invalido' }), 'utf-8');

    await assert.rejects(
      () => loadBooks(filePath),
      (err) => err instanceof StorageError && err.message === ERROR_MSG.STORAGE_READ_FAIL
    );

    await fs.writeFile(filePath, JSON.stringify(['texto']), 'utf-8');
    await assert.rejects(
      () => loadBooks(filePath),
      (err) => err instanceof StorageError && err.message === ERROR_MSG.STORAGE_READ_FAIL
    );
  });

  it('deve lançar StorageError com STORAGE_WRITE_FAIL quando falhar a gravação', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'openlib-write-fail-'));
    tempDirs.push(dir);

    await assert.rejects(
      () => saveBooks('nao-e-array', path.join(dir, 'books.json')),
      (err) => err instanceof StorageError && err.message === ERROR_MSG.STORAGE_WRITE_FAIL
    );

    await assert.rejects(
      () => saveBooks([], dir),
      (err) => err instanceof StorageError && err.message === ERROR_MSG.STORAGE_WRITE_FAIL
    );
  });

  it('deve resolver caminhos de usuário graváveis para Windows, macOS, Linux e OPENLIB_DATA_DIR', () => {
    assert.equal(
      resolveDataFilePath({
        platform: 'win32',
        env: { LOCALAPPDATA: 'C:\\Users\\Ana\\AppData\\Local' },
        homedir: 'C:\\Users\\Ana',
      }),
      'C:\\Users\\Ana\\AppData\\Local\\openlib\\books.json'
    );

    assert.equal(
      resolveDataFilePath({
        platform: 'win32',
        env: {},
        homedir: 'C:\\Users\\Ana',
      }),
      'C:\\Users\\Ana\\AppData\\Local\\openlib\\books.json'
    );

    assert.equal(
      resolveDataFilePath({
        platform: 'darwin',
        env: {},
        homedir: '/Users/ana',
      }),
      '/Users/ana/Library/Application Support/openlib/books.json'
    );

    assert.equal(
      resolveDataFilePath({
        platform: 'linux',
        env: {},
        homedir: '/home/ana',
      }),
      '/home/ana/.local/share/openlib/books.json'
    );

    assert.equal(
      resolveDataFilePath({
        platform: 'linux',
        env: { XDG_DATA_HOME: '/custom/xdg' },
        homedir: '/home/ana',
      }),
      '/custom/xdg/openlib/books.json'
    );

    assert.equal(
      resolveDataFilePath({
        platform: 'linux',
        env: { XDG_DATA_HOME: 'relative/path' },
        homedir: '/home/ana',
      }),
      '/home/ana/.local/share/openlib/books.json'
    );

    assert.equal(
      resolveDataFilePath({
        platform: 'linux',
        env: { OPENLIB_DATA_DIR: '/var/lib/meu-openlib' },
        homedir: '/home/ana',
      }),
      '/var/lib/meu-openlib/books.json'
    );
  });

  it('deve rejeitar caminhos inválidos com caractere nulo ou vazios', async () => {
    await assert.rejects(
      () => loadBooks(''),
      (err) => err instanceof StorageError && err.message === ERROR_MSG.STORAGE_READ_FAIL
    );

    await assert.rejects(
      () => saveBooks([], 'books\0.json'),
      (err) => err instanceof StorageError && err.message === ERROR_MSG.STORAGE_WRITE_FAIL
    );
  });

  it('deve informar erro específico quando faltar permissão de leitura ou escrita', async (t) => {
    const filePath = await createTempFilePath('protected/books.json');
    const permissionError = Object.assign(new Error('Permission denied'), {
      code: 'EACCES',
    });

    t.mock.method(fs, 'mkdir', async () => {
      throw permissionError;
    });

    await assert.rejects(
      () => saveBooks([], filePath),
      (err) =>
        err instanceof StorageError &&
        err.message === ERROR_MSG.STORAGE_PERMISSION_FAIL(filePath)
    );

    t.mock.restoreAll();
    t.mock.method(fs, 'readFile', async () => {
      throw permissionError;
    });

    await assert.rejects(
      () => loadBooks(filePath),
      (err) =>
        err instanceof StorageError &&
        err.message === ERROR_MSG.STORAGE_PERMISSION_FAIL(filePath)
    );
  });
});
