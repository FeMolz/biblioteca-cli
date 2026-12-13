import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Book } from '../models/Book.js';
import { ERROR_MSG } from '../constants/errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DATA_FILE = path.resolve(__dirname, '../../data/books.json');

export class StorageError extends Error {
  constructor(message, { cause } = {}) {
    super(message, { cause });
    this.name = 'StorageError';
  }
}

function isPlainRecord(item) {
  return typeof item === 'object' && item !== null && !Array.isArray(item);
}

function serializeBook(book) {
  return {
    id: book.id,
    titulo: book.titulo,
    autor: book.autor,
    editora: book.editora,
    paginas: book.paginas,
    anoLeitura: book.anoLeitura,
    dataLancamento: book.dataLancamento,
  };
}

/**
 * Carrega e hidrata os livros persistidos em JSON.
 * Cria um arquivo vazio caso não exista (ENOENT).
 */
export async function loadBooks(filePath = DATA_FILE) {
  try {
    const data = await fs.readFile(filePath, 'utf-8');
    const parsedData = JSON.parse(data);

    if (!Array.isArray(parsedData) || !parsedData.every(isPlainRecord)) {
      throw new StorageError(ERROR_MSG.STORAGE_READ_FAIL);
    }

    return parsedData.map((item) => new Book(item));
  } catch (error) {
    if (error?.code === 'ENOENT') {
      await saveBooks([], filePath);
      return [];
    }

    if (error instanceof StorageError) {
      throw error;
    }

    throw new StorageError(ERROR_MSG.STORAGE_READ_FAIL, { cause: error });
  }
}

async function replaceFileSafely(tempFile, filePath, jsonString) {
  try {
    await fs.rename(tempFile, filePath);
  } catch (error) {
    // Em diretórios sincronizados no Windows (ex.: OneDrive), rename pode sofrer lock transitório.
    if (error?.code === 'EPERM' || error?.code === 'EBUSY' || error?.code === 'EACCES') {
      await fs.writeFile(filePath, jsonString, 'utf-8');
      await fs.rm(tempFile, { force: true }).catch(() => {});
      return;
    }
    throw error;
  }
}

/**
 * Persiste a lista de livros em disco de forma atômica.
 */
export async function saveBooks(books, filePath = DATA_FILE) {
  if (!Array.isArray(books)) {
    throw new StorageError(ERROR_MSG.STORAGE_WRITE_FAIL);
  }

  const dir = path.dirname(filePath);
  const tempFile = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${Date.now()}.tmp`
  );

  try {
    await fs.mkdir(dir, { recursive: true });
    const payload = books.map(serializeBook);
    const jsonString = JSON.stringify(payload, null, 2);

    await fs.writeFile(tempFile, jsonString, 'utf-8');
    await replaceFileSafely(tempFile, filePath, jsonString);
  } catch (error) {
    await fs.rm(tempFile, { force: true }).catch(() => {});

    if (error instanceof StorageError) {
      throw error;
    }

    throw new StorageError(ERROR_MSG.STORAGE_WRITE_FAIL, { cause: error });
  }
}
