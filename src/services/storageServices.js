import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Book } from '../models/Book.js';
import { ERROR_MSG } from '../constants/errors.js';

const PERMISSION_ERROR_CODES = new Set(['EACCES', 'EPERM', 'EROFS']);

function isPermissionError(error) {
  return PERMISSION_ERROR_CODES.has(error?.code);
}

function isValidFilePath(filePath) {
  return (
    typeof filePath === 'string' &&
    filePath.trim() !== '' &&
    !filePath.includes('\0')
  );
}

/**
 * Resolve o caminho do arquivo books.json em diretório gravável do usuário,
 * evitando pastas de instalação protegidas nos diferentes sistemas operacionais.
 */
export class StorageError extends Error {
  constructor(message, { cause } = {}) {
    super(message, { cause });
    this.name = 'StorageError';
  }
}

export function resolveDataFilePath({
  env = process.env,
  platform = process.platform,
  homedir = os.homedir(),
} = {}) {
  const pathImpl = platform === 'win32' ? path.win32 : path.posix;
  const customDir = env?.OPENLIB_DATA_DIR?.trim();

  if (customDir) {
    return pathImpl.join(pathImpl.resolve(customDir), 'books.json');
  }

  const resolvedHome =
    String(homedir ?? '').trim() ||
    env?.HOME?.trim() ||
    env?.USERPROFILE?.trim() ||
    '';

  let baseDir = '';

  if (platform === 'win32') {
    const localAppData = env?.LOCALAPPDATA?.trim();
    if (localAppData && pathImpl.isAbsolute(localAppData)) {
      baseDir = localAppData;
    } else if (resolvedHome) {
      baseDir = pathImpl.join(resolvedHome, 'AppData', 'Local');
    }
  } else if (platform === 'darwin') {
    const xdgDataHome = env?.XDG_DATA_HOME?.trim();
    if (xdgDataHome && pathImpl.isAbsolute(xdgDataHome)) {
      baseDir = xdgDataHome;
    } else if (resolvedHome) {
      baseDir = pathImpl.join(resolvedHome, 'Library', 'Application Support');
    }
  } else {
    const xdgDataHome = env?.XDG_DATA_HOME?.trim();
    if (xdgDataHome && pathImpl.isAbsolute(xdgDataHome)) {
      baseDir = xdgDataHome;
    } else if (resolvedHome) {
      baseDir = pathImpl.join(resolvedHome, '.local', 'share');
    }
  }

  if (!baseDir) {
    throw new StorageError(ERROR_MSG.STORAGE_WRITE_FAIL);
  }

  return pathImpl.join(baseDir, 'openlib', 'books.json');
}

export const DATA_FILE = resolveDataFilePath();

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
export async function loadBooks(filePath = resolveDataFilePath()) {
  if (!isValidFilePath(filePath)) {
    throw new StorageError(ERROR_MSG.STORAGE_READ_FAIL);
  }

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

    if (isPermissionError(error)) {
      throw new StorageError(ERROR_MSG.STORAGE_PERMISSION_FAIL(filePath), {
        cause: error,
      });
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
      await fs.writeFile(filePath, jsonString, {
        encoding: 'utf-8',
        mode: 0o600,
      });
      await fs.rm(tempFile, { force: true }).catch(() => {});
      return;
    }
    throw error;
  }
}

/**
 * Persiste a lista de livros em disco de forma atômica.
 */
export async function saveBooks(books, filePath = resolveDataFilePath()) {
  if (!Array.isArray(books) || !isValidFilePath(filePath)) {
    throw new StorageError(ERROR_MSG.STORAGE_WRITE_FAIL);
  }

  const dir = path.dirname(filePath);
  const tempFile = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${randomUUID()}.tmp`
  );

  try {
    await fs.mkdir(dir, { recursive: true, mode: 0o700 });
    const payload = books.map(serializeBook);
    const jsonString = JSON.stringify(payload, null, 2);

    await fs.writeFile(tempFile, jsonString, {
      encoding: 'utf-8',
      flag: 'wx',
      mode: 0o600,
    });
    await replaceFileSafely(tempFile, filePath, jsonString);
  } catch (error) {
    await fs.rm(tempFile, { force: true }).catch(() => {});

    if (error instanceof StorageError) {
      throw error;
    }

    if (isPermissionError(error)) {
      throw new StorageError(ERROR_MSG.STORAGE_PERMISSION_FAIL(filePath), {
        cause: error,
      });
    }

    throw new StorageError(ERROR_MSG.STORAGE_WRITE_FAIL, { cause: error });
  }
}
