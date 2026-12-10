import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Book } from '../models/Book.js';
import { ERROR_MSG } from '../constants/errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.resolve(__dirname, '../../data/books.json');

export async function loadBooks() {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf-8');
    const parsedData = JSON.parse(data);

    if (!Array.isArray(parsedData)) throw new Error(ERROR_MSG.STORAGE_READ_FAIL);

    const books = parsedData.map((item) => new Book(item));

    return books;

  } catch(error) {
    if (error.code === 'ENOENT') {
      await saveBooks([]);
      return [];
    }
    
    console.error(ERROR_MSG.STORAGE_READ_FAIL);
    console.error(error);
    process.exit(1);
  }
}

export async function saveBooks(books) {
  try {
    await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
    const jsonString = JSON.stringify(books, null, 2);
    await fs.writeFile(DATA_FILE, jsonString, 'utf-8');

  } catch(error) {
    console.error(ERROR_MSG.STORAGE_WRITE_FAIL);
    process.exit(1);
  }
}