import { ERROR_MSG } from '../constants/errors.js';
import { Book } from '../models/Book.js';
import { defaultTheme } from '../cli/theme.js';
import * as defaultStorage from '../services/storageServices.js';

const CANCEL_TOKEN = ':cancel';
const CLEAR_FIELD_TOKEN = '-';
const TABLE_COLUMN_GAP = 2;

const OPTIONAL_FIELDS = Object.freeze([
  { key: 'autor', label: 'Autor' },
  { key: 'editora', label: 'Editora' },
  { key: 'paginas', label: 'Número de páginas' },
  { key: 'anoLeitura', label: 'Ano de leitura' },
  { key: 'dataLancamento', label: 'Data de lançamento' },
]);

function normalizeValue(value) {
  return String(value ?? '').trim().toLowerCase();
}

function findBookIndexByTitle(books, title) {
  const normalizedTarget = normalizeValue(title);
  return books.findIndex((book) => book.getNormalized() === normalizedTarget);
}

function findBookByTitle(books, title) {
  const index = findBookIndexByTitle(books, title);
  return index === -1 ? null : books[index];
}

function hasDuplicateTitle(books, title, ignoreId = null) {
  const normalizedTarget = normalizeValue(title);
  return books.some(
    (book) => book.id !== ignoreId && book.getNormalized() === normalizedTarget
  );
}

function matchesReadingDate(book, targetQuery) {
  const recorded = normalizeValue(book.anoLeitura);
  const target = normalizeValue(targetQuery);
  if (!recorded || !target) return false;

  return (
    recorded === target ||
    recorded.endsWith(`/${target}`) ||
    recorded.startsWith(`${target}-`)
  );
}

function matchesAuthor(book, targetQuery) {
  const recordedAuthor = normalizeValue(book.autor);
  const target = normalizeValue(targetQuery);
  if (!recordedAuthor || !target) return false;

  return recordedAuthor.includes(target);
}

function matchesFilter(book, targetQuery) {
  return (
    matchesReadingDate(book, targetQuery) || matchesAuthor(book, targetQuery)
  );
}

function isCancelCommand(value) {
  return String(value ?? '').trim().toLowerCase() === CANCEL_TOKEN;
}

function validateSingleParam(command, args, { required }, { logger, theme }) {
  if (required && args.length === 0) {
    logger.error(theme.error(ERROR_MSG.NO_PARAM(command)));
    return false;
  }

  if (args.length > 1) {
    logger.error(theme.error(ERROR_MSG.TOO_MANY_PARAMS(command)));
    return false;
  }

  return true;
}

async function askField(rl, promptText, theme) {
  if (!rl || typeof rl.question !== 'function') {
    throw new Error('Interface readline inválida para leitura interativa.');
  }

  try {
    const answer = await rl.question(theme.fieldPrompt(promptText));
    if (isCancelCommand(answer)) {
      return { canceled: true, value: '' };
    }
    return { canceled: false, value: answer };
  } catch (error) {
    if (error?.name === 'AbortError' || error?.code === 'ERR_USE_AFTER_CLOSE') {
      return { canceled: true, value: '' };
    }
    throw error;
  }
}

function resolveEditFieldValue(input, currentValue) {
  const trimmed = input.trim();
  if (trimmed === '') return currentValue;
  if (trimmed === CLEAR_FIELD_TOKEN) return '';
  return trimmed;
}

async function promptOptionalFields(rl, theme, currentBook = null) {
  const values = {};

  for (const { key, label } of OPTIONAL_FIELDS) {
    const promptText = currentBook
      ? `${label} [${currentBook[key]}]: `
      : `${label}: `;

    const response = await askField(rl, promptText, theme);
    if (response.canceled) {
      return { canceled: true, values: null };
    }

    values[key] = currentBook
      ? resolveEditFieldValue(response.value, currentBook[key])
      : response.value.trim();
  }

  return { canceled: false, values };
}

function formatBooksTable(books, theme) {
  const headers = ['Título', 'Autor'];
  const rows = books.map((book) => [book.titulo || '-', book.autor || '-']);

  const colWidths = headers.map((header, colIndex) =>
    Math.max(header.length, ...rows.map((row) => row[colIndex].length))
  );

  const formatRow = (columns) =>
    columns
      .map((col, idx) =>
        idx === columns.length - 1
          ? col
          : col.padEnd(colWidths[idx] + TABLE_COLUMN_GAP)
      )
      .join('');

  return [theme.tableHeader(formatRow(headers)), ...rows.map(formatRow)].join('\n');
}

function formatBookDetails(book, theme) {
  return [
    `${theme.label('Título:')} ${book.titulo}`,
    `${theme.label('Autor:')} ${book.autor || '-'}`,
    `${theme.label('Editora:')} ${book.editora || '-'}`,
    `${theme.label('Número de páginas:')} ${book.paginas || '-'}`,
    `${theme.label('Ano de leitura:')} ${book.anoLeitura || '-'}`,
    `${theme.label('Data de lançamento:')} ${book.dataLancamento || '-'}`,
  ].join('\n');
}

async function runWithSpinner(ui, text, task, options) {
  if (typeof ui?.withSpinner === 'function') {
    return ui.withSpinner(text, task, options);
  }
  return task();
}

async function handleAdd(args, { rl, storage, logger, theme, ui }) {
  if (!validateSingleParam('ADD', args, { required: false }, { logger, theme })) {
    return;
  }

  const books = await runWithSpinner(ui, 'Carregando biblioteca...', () =>
    storage.loadBooks()
  );
  let titulo = '';

  if (args.length === 1) {
    titulo = args[0].trim();
  } else {
    const titlePrompt = await askField(rl, 'Título: ', theme);
    if (titlePrompt.canceled) {
      logger.log(theme.warning(ERROR_MSG.ACTION_CANCELED));
      return;
    }
    titulo = titlePrompt.value.trim();
  }

  if (!titulo) {
    logger.error(theme.error(ERROR_MSG.MISSING_REQUIRED_FIELD));
    return;
  }

  if (hasDuplicateTitle(books, titulo)) {
    logger.error(theme.error(ERROR_MSG.IN_STORAGE(titulo)));
    return;
  }

  const optionalResult = await promptOptionalFields(rl, theme);
  if (optionalResult.canceled) {
    logger.log(theme.warning(ERROR_MSG.ACTION_CANCELED));
    return;
  }

  const newBook = new Book({
    titulo,
    ...optionalResult.values,
  });

  await runWithSpinner(ui, 'Salvando livro...', () =>
    storage.saveBooks([...books, newBook])
  );
  logger.log(theme.success('Livro cadastrado.'));
}

async function handleEdit(args, { rl, storage, logger, theme, ui }) {
  if (!validateSingleParam('EDIT', args, { required: true }, { logger, theme })) {
    return;
  }

  const books = await runWithSpinner(ui, 'Carregando biblioteca...', () =>
    storage.loadBooks()
  );
  const bookIndex = findBookIndexByTitle(books, args[0]);

  if (bookIndex === -1) {
    logger.error(theme.error(ERROR_MSG.CONTENT_NOT_FOUND(args[0])));
    return;
  }

  const currentBook = books[bookIndex];

  const titlePrompt = await askField(rl, `Título [${currentBook.titulo}]: `, theme);
  if (titlePrompt.canceled) {
    logger.log(theme.warning(ERROR_MSG.ACTION_CANCELED));
    return;
  }

  const nextTitle = resolveEditFieldValue(titlePrompt.value, currentBook.titulo);

  if (nextTitle !== '' && hasDuplicateTitle(books, nextTitle, currentBook.id)) {
    logger.error(theme.error(ERROR_MSG.IN_STORAGE(nextTitle)));
    return;
  }

  const optionalResult = await promptOptionalFields(rl, theme, currentBook);
  if (optionalResult.canceled) {
    logger.log(theme.warning(ERROR_MSG.ACTION_CANCELED));
    return;
  }

  const updatedBook = new Book({
    id: currentBook.id,
    titulo: nextTitle,
    ...optionalResult.values,
  });

  if (updatedBook.isEmpty()) {
    const remainingBooks = books.filter((book) => book.id !== currentBook.id);
    await runWithSpinner(ui, 'Removendo livro vazio...', () =>
      storage.saveBooks(remainingBooks)
    );
    logger.log(theme.warning(ERROR_MSG.DELETED_NO_PARAM(currentBook.titulo)));
    return;
  }

  if (!updatedBook.titulo.trim()) {
    logger.error(theme.error(ERROR_MSG.MISSING_REQUIRED_FIELD));
    return;
  }

  const updatedBooks = books.map((book, idx) =>
    idx === bookIndex ? updatedBook : book
  );

  await runWithSpinner(ui, 'Salvando alterações...', () =>
    storage.saveBooks(updatedBooks)
  );
  logger.log(theme.success('Livro atualizado.'));
}

async function handleShow(args, { storage, logger, theme, ui }) {
  const books = await runWithSpinner(ui, 'Carregando livros...', () =>
    storage.loadBooks()
  );

  if (args.length === 0) {
    if (books.length === 0) {
      logger.log(theme.warning(ERROR_MSG.EMPTY_LIBRARY));
      return;
    }

    logger.log(formatBooksTable(books, theme));
    return;
  }

  const foundBooks = [];
  const notFoundTitles = [];

  for (const title of args) {
    const book = findBookByTitle(books, title);
    if (book) {
      foundBooks.push(book);
    } else {
      notFoundTitles.push(title);
    }
  }

  if (foundBooks.length > 0) {
    logger.log(formatBooksTable(foundBooks, theme));
  }

  for (const missingTitle of notFoundTitles) {
    logger.error(theme.error(ERROR_MSG.CONTENT_NOT_FOUND(missingTitle)));
  }
}

async function handleFilter(args, { storage, logger, theme, ui }) {
  if (args.length === 0) {
    logger.error(theme.error(ERROR_MSG.NO_FILTER_PARAM('FILTER')));
    return;
  }

  if (args.length > 1) {
    logger.error(theme.error(ERROR_MSG.TOO_MANY_FILTER_PARAMS('FILTER')));
    return;
  }

  const filterCriteria = args[0].trim();
  const books = await runWithSpinner(ui, 'Filtrando acervo...', () =>
    storage.loadBooks()
  );

  if (books.length === 0) {
    logger.log(theme.warning(ERROR_MSG.EMPTY_LIBRARY));
    return;
  }

  const matchingBooks = books.filter((book) =>
    matchesFilter(book, filterCriteria)
  );

  if (matchingBooks.length === 0) {
    logger.log(theme.warning(ERROR_MSG.NO_BOOKS_FOR_FILTER(filterCriteria)));
    return;
  }

  logger.log(theme.label(`Livros encontrados para "${filterCriteria}":`));
  for (const book of matchingBooks) {
    logger.log(`- ${book.titulo}`);
  }
}

async function handleDel(
  args,
  { storage, logger, theme, ui, interactive, skipConfirm }
) {
  if (args.length === 0) {
    logger.error(theme.error(ERROR_MSG.NO_PARAM('DEL')));
    return;
  }

  let remainingBooks = await runWithSpinner(ui, 'Carregando biblioteca...', () =>
    storage.loadBooks()
  );
  const matchedBooks = [];
  let hasChanges = false;

  for (const title of args) {
    const targetBook = findBookByTitle(remainingBooks, title);

    if (!targetBook) {
      logger.error(theme.error(ERROR_MSG.CONTENT_NOT_FOUND(title)));
      continue;
    }

    if (
      interactive &&
      !skipConfirm &&
      typeof ui?.confirm === 'function'
    ) {
      const confirmed = await ui.confirm(`Remover "${targetBook.titulo}"?`);
      if (!confirmed) {
        logger.log(theme.warning(ERROR_MSG.ACTION_CANCELED));
        continue;
      }
    }

    remainingBooks = remainingBooks.filter((book) => book.id !== targetBook.id);
    hasChanges = true;
    matchedBooks.push(targetBook.titulo);
  }

  if (hasChanges) {
    await runWithSpinner(ui, 'Removendo livro(s)...', () =>
      storage.saveBooks(remainingBooks)
    );
    for (const removedTitle of matchedBooks) {
      logger.log(theme.success(`Livro "${removedTitle}" removido.`));
    }
  }
}

async function handleInfo(args, { storage, logger, theme, ui }) {
  if (!validateSingleParam('INFO', args, { required: true }, { logger, theme })) {
    return;
  }

  const books = await runWithSpinner(ui, 'Buscando detalhes...', () =>
    storage.loadBooks()
  );
  const book = findBookByTitle(books, args[0]);

  if (!book) {
    logger.error(theme.error(ERROR_MSG.CONTENT_NOT_FOUND(args[0])));
    return;
  }

  logger.log(formatBookDetails(book, theme));
}

function handleHelp(_, { logger, theme }) {
  const title =
    typeof theme.fadeAccent === 'function'
      ? theme.fadeAccent('Comandos disponíveis:')
      : theme.label('Comandos disponíveis:');

  const helpText = [
    title,
    `  ${theme.command('ADD')} [título]                 Cadastra um livro (Enter pula campos opcionais)`,
    `  ${theme.command('EDIT')} <título>                Edita um livro (Enter mantém, "-" limpa)`,
    `  ${theme.command('SHOW')} [título1, título2...]   Lista todos os livros ou busca títulos`,
    `  ${theme.command('FILTER')} <ano/data|autor>      Lista títulos por data de leitura ou autor`,
    `  ${theme.command('DEL')} <título1, título2...>    Remove um ou mais livros`,
    `  ${theme.command('INFO')} <título>                Exibe detalhes de um livro`,
    `  ${theme.command('MENU')}                         Abre o menu interativo com setas (inquirer)`,
    `  ${theme.command('HELP')}                         Exibe esta ajuda`,
    `  ${theme.command('CLEAR')}                        Limpa a tela do terminal`,
    `  ${theme.command('QUIT')}                         Encerra o programa`,
    '',
    theme.muted('Dica: digite ":cancel" em qualquer pergunta interativa para cancelar.'),
  ].join('\n');

  logger.log(helpText);
}

async function handleMenu(_, { storage, logger, theme, ui, quit }) {
  if (typeof ui?.runMenu !== 'function') {
    logger.log(
      theme.warning('O modo MENU está disponível apenas em terminal interativo.')
    );
    return;
  }

  const outcome = await ui.runMenu({
    storage,
    logger,
    theme,
    ui,
    executeCommand,
  });

  if (outcome === 'QUIT' && typeof quit === 'function') {
    quit();
  }
}

function handleClear(_, { logger, ui, interactive }) {
  logger.clear();
  if (interactive && typeof ui?.showBanner === 'function') {
    ui.showBanner();
  }
}

function handleQuit(_, { quit }) {
  if (typeof quit === 'function') {
    quit();
  }
}

const COMMANDS = Object.freeze({
  ADD: handleAdd,
  EDIT: handleEdit,
  SHOW: handleShow,
  FILTER: handleFilter,
  DEL: handleDel,
  INFO: handleInfo,
  MENU: handleMenu,
  HELP: handleHelp,
  CLEAR: handleClear,
  QUIT: handleQuit,
});

/**
 * Executa um comando já interpretado pelo parser dentro do contexto da CLI.
 */
export async function executeCommand(parsedInput, context = {}) {
  const logger = context.logger ?? console;
  const theme = context.theme ?? defaultTheme;

  if (!parsedInput) {
    return;
  }

  if (parsedInput.error) {
    logger.error(theme.error(parsedInput.error));
    return;
  }

  const { command, args = [] } = parsedInput;

  if (!Object.hasOwn(COMMANDS, command)) {
    logger.error(theme.error(ERROR_MSG.UNKNOWN_COMMAND(command)));
    return;
  }

  const deps = {
    rl: context.rl,
    quit: context.quit,
    storage: context.storage ?? defaultStorage,
    logger,
    theme,
    ui: context.ui,
    interactive: Boolean(context.interactive),
    skipConfirm: Boolean(context.skipConfirm),
  };

  const handler = COMMANDS[command];
  await handler(args, deps);
}
