import inquirer from 'inquirer';
import { ERROR_MSG } from '../constants/errors.js';

const MENU_FIELDS = Object.freeze([
  { key: 'titulo', label: 'Título' },
  { key: 'autor', label: 'Autor' },
  { key: 'editora', label: 'Editora' },
  { key: 'paginas', label: 'Número de páginas' },
  { key: 'anoLeitura', label: 'Ano de leitura' },
  { key: 'dataLancamento', label: 'Data de lançamento' },
]);

export function isInteractiveTerminal(
  input = process.stdin,
  output = process.stdout
) {
  return Boolean(input?.isTTY && output?.isTTY);
}

export function isPromptAbortError(error) {
  return (
    error?.name === 'ExitPromptError' ||
    error?.name === 'AbortError' ||
    error?.code === 'ERR_USE_AFTER_CLOSE'
  );
}

/**
 * Solicita confirmação interativa usando inquirer.
 */
export async function confirmAction(
  message,
  { defaultValue = false, promptFn = inquirer.prompt } = {}
) {
  try {
    const { confirmed } = await promptFn([
      {
        type: 'confirm',
        name: 'confirmed',
        message,
        default: defaultValue,
      },
    ]);
    return Boolean(confirmed);
  } catch (error) {
    if (isPromptAbortError(error)) {
      return false;
    }
    throw error;
  }
}

function createScriptedRl(answers) {
  let index = 0;
  return {
    question: async () => answers[index++] ?? '',
  };
}

async function selectSingleBook(books, message, promptFn) {
  const { selectedTitle } = await promptFn([
    {
      type: 'select',
      name: 'selectedTitle',
      message,
      choices: books.map((book) => ({
        name: book.autor ? `${book.titulo} — ${book.autor}` : book.titulo,
        value: book.titulo,
      })),
    },
  ]);

  return selectedTitle;
}

/**
 * Menu interativo guiado com inquirer (select, checkbox, input e confirm).
 * Reutiliza executeCommand para manter todas as validações em um único lugar.
 */
export async function runInteractiveMenu({
  storage,
  logger,
  theme,
  ui,
  executeCommand,
  promptFn = inquirer.prompt,
}) {
  const withSpinner = ui?.withSpinner ?? ((_, task) => task());

  logger.log(
    `\n${theme.fadeAccent('Modo interativo')} ${theme.muted('(use as setas e Enter; Ctrl+C volta ao prompt)')}`
  );

  while (true) {
    let action;
    try {
      const answer = await promptFn([
        {
          type: 'select',
          name: 'action',
          message: theme.fadeAccent('O que você deseja fazer?'),
          choices: [
            { name: 'Listar livros (SHOW)', value: 'SHOW' },
            { name: 'Cadastrar livro (ADD)', value: 'ADD' },
            { name: 'Filtrar livros (FILTER)', value: 'FILTER' },
            { name: 'Detalhes de um livro (INFO)', value: 'INFO' },
            { name: 'Editar livro (EDIT)', value: 'EDIT' },
            { name: 'Remover livro(s) (DEL)', value: 'DEL' },
            { name: 'Ajuda (HELP)', value: 'HELP' },
            { name: 'Voltar ao prompt openlib>', value: 'REPL' },
            { name: 'Sair (QUIT)', value: 'QUIT' },
          ],
        },
      ]);
      action = answer.action;
    } catch (error) {
      if (isPromptAbortError(error)) {
        return 'REPL';
      }
      throw error;
    }

    if (action === 'REPL' || action === 'QUIT') {
      return action;
    }

    try {
      if (action === 'SHOW' || action === 'HELP') {
        await executeCommand(
          { command: action, args: [] },
          { storage, logger, theme, ui, interactive: true }
        );
        continue;
      }

      if (action === 'FILTER') {
        const { criteria } = await promptFn([
          {
            type: 'input',
            name: 'criteria',
            message: theme.fieldPrompt('Filtrar por ano/data de leitura ou autor:'),
            validate: (value) =>
              value.trim().length > 0 || 'Informe um critério de filtro.',
          },
        ]);

        await executeCommand(
          { command: 'FILTER', args: [criteria.trim()] },
          { storage, logger, theme, ui, interactive: true }
        );
        continue;
      }

      if (action === 'ADD') {
        const answers = await promptFn(
          MENU_FIELDS.map(({ key, label }) => ({
            type: 'input',
            name: key,
            message: theme.fieldPrompt(
              key === 'titulo' ? `${label} (obrigatório):` : `${label} (opcional):`
            ),
            validate:
              key === 'titulo'
                ? (value) => value.trim().length > 0 || ERROR_MSG.MISSING_REQUIRED_FIELD
                : undefined,
          }))
        );

        await executeCommand(
          { command: 'ADD', args: [] },
          {
            rl: createScriptedRl(MENU_FIELDS.map(({ key }) => answers[key] ?? '')),
            storage,
            logger,
            theme,
            ui,
            interactive: true,
          }
        );
        continue;
      }

      const books = await withSpinner(
        'Carregando biblioteca...',
        () => storage.loadBooks()
      );

      if (books.length === 0) {
        logger.log(theme.warning(ERROR_MSG.EMPTY_LIBRARY));
        continue;
      }

      if (action === 'INFO') {
        const selectedTitle = await selectSingleBook(
          books,
          theme.fieldPrompt('Escolha um livro para ver os detalhes:'),
          promptFn
        );

        await executeCommand(
          { command: 'INFO', args: [selectedTitle] },
          { storage, logger, theme, ui, interactive: true }
        );
        continue;
      }

      if (action === 'EDIT') {
        const selectedTitle = await selectSingleBook(
          books,
          theme.fieldPrompt('Escolha um livro para editar:'),
          promptFn
        );
        const currentBook = books.find((book) => book.titulo === selectedTitle);
        if (!currentBook) {
          logger.error(theme.error(ERROR_MSG.CONTENT_NOT_FOUND(selectedTitle)));
          continue;
        }

        logger.log(
          theme.muted('Dica: mantenha com Enter ou digite "-" para limpar um campo.')
        );
        const answers = await promptFn(
          MENU_FIELDS.map(({ key, label }) => ({
            type: 'input',
            name: key,
            message: theme.fieldPrompt(`${label}:`),
            default: currentBook[key] || '',
          }))
        );

        await executeCommand(
          { command: 'EDIT', args: [selectedTitle] },
          {
            rl: createScriptedRl(MENU_FIELDS.map(({ key }) => answers[key] ?? '')),
            storage,
            logger,
            theme,
            ui,
            interactive: true,
          }
        );
        continue;
      }

      if (action === 'DEL') {
        const { selectedTitles } = await promptFn([
          {
            type: 'checkbox',
            name: 'selectedTitles',
            message: theme.fieldPrompt('Selecione o(s) livro(s) para remover:'),
            choices: books.map((book) => ({
              name: book.autor ? `${book.titulo} — ${book.autor}` : book.titulo,
              value: book.titulo,
            })),
          },
        ]);

        if (!selectedTitles || selectedTitles.length === 0) {
          logger.log(theme.warning(ERROR_MSG.ACTION_CANCELED));
          continue;
        }

        const confirmed = await confirmAction(
          selectedTitles.length === 1
            ? `Remover "${selectedTitles[0]}"?`
            : `Remover ${selectedTitles.length} livros selecionados?`,
          { defaultValue: false, promptFn }
        );

        if (!confirmed) {
          logger.log(theme.warning(ERROR_MSG.ACTION_CANCELED));
          continue;
        }

        await executeCommand(
          { command: 'DEL', args: selectedTitles },
          {
            storage,
            logger,
            theme,
            ui,
            interactive: true,
            skipConfirm: true,
          }
        );
      }
    } catch (error) {
      if (isPromptAbortError(error)) {
        logger.log(theme.warning(ERROR_MSG.ACTION_CANCELED));
        continue;
      }
      throw error;
    }
  }
}
