import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { executeCommand } from '../src/controllers/bookController.js';
import { parseInput } from '../src/cli/parser.js';
import { ERROR_MSG } from '../src/constants/errors.js';
import { Book } from '../src/models/Book.js';

function createMemoryStorage(initialBooks = []) {
  let db = initialBooks.map((b) => new Book(b));
  return {
    get items() {
      return db;
    },
    loadBooks: async () => db.map((b) => new Book(b)),
    saveBooks: async (books) => {
      db = books.map((b) => new Book(b));
    },
  };
}

function createTestContext(storage, answers = []) {
  const logs = [];
  const errors = [];
  let cleared = false;
  let quitCalled = false;
  let index = 0;

  return {
    logs,
    errors,
    get cleared() {
      return cleared;
    },
    get quitCalled() {
      return quitCalled;
    },
    context: {
      storage,
      rl: {
        question: async () => answers[index++] ?? '',
      },
      quit: () => {
        quitCalled = true;
      },
      logger: {
        log: (msg) => logs.push(msg),
        error: (msg) => errors.push(msg),
        clear: () => {
          cleared = true;
        },
      },
    },
  };
}

describe('Controller de Livros (bookController)', () => {
  let storage;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  describe('Comando ADD', () => {
    it('deve cadastrar um livro solicitando título e campos opcionais', async () => {
      const testCtx = createTestContext(storage, [
        'Duna',
        'Frank Herbert',
        'Aleph',
        '680',
        '2026',
        '1965',
      ]);
      await executeCommand(parseInput('ADD'), testCtx.context);

      assert.deepEqual(testCtx.logs, ['Livro cadastrado.']);
      assert.equal(storage.items.length, 1);
      assert.equal(storage.items[0].titulo, 'Duna');
      assert.equal(storage.items[0].autor, 'Frank Herbert');
      assert.equal(storage.items[0].editora, 'Aleph');
      assert.equal(storage.items[0].paginas, '680');
      assert.equal(storage.items[0].anoLeitura, '2026');
      assert.equal(storage.items[0].dataLancamento, '1965');
    });

    it('deve cadastrar um livro com título passado na linha de comando', async () => {
      const testCtx = createTestContext(storage, ['J. R. R. Tolkien', 'HarperCollins']);
      await executeCommand(parseInput('ADD O Hobbit'), testCtx.context);

      assert.deepEqual(testCtx.logs, ['Livro cadastrado.']);
      assert.equal(storage.items.length, 1);
      assert.equal(storage.items[0].titulo, 'O Hobbit');
    });

    it('deve salvar campos opcionais como vazio quando usuário apenas apertar Enter', async () => {
      const testCtx = createTestContext(storage, ['1984', '', '', '', '', '']);
      await executeCommand(parseInput('ADD'), testCtx.context);

      assert.equal(storage.items.length, 1);
      assert.equal(storage.items[0].autor, '');
      assert.equal(storage.items[0].editora, '');
      assert.equal(storage.items[0].paginas, '');
      assert.equal(storage.items[0].anoLeitura, '');
      assert.equal(storage.items[0].dataLancamento, '');
    });

    it('deve rejeitar cadastro sem título (MISSING_REQUIRED_FIELD)', async () => {
      const testCtx = createTestContext(storage, ['   ']);
      await executeCommand(parseInput('ADD'), testCtx.context);

      assert.deepEqual(testCtx.errors, [ERROR_MSG.MISSING_REQUIRED_FIELD]);
      assert.equal(storage.items.length, 0);
    });

    it('deve rejeitar título duplicado ignorando caixa e espaços (IN_STORAGE)', async () => {
      storage = createMemoryStorage([{ titulo: 'Duna', autor: 'Frank Herbert', editora: 'Aleph' }]);
      const testCtx = createTestContext(storage, ['Autor', 'Editora']);

      await executeCommand(parseInput('ADD   duna  '), testCtx.context);

      assert.deepEqual(testCtx.errors, [ERROR_MSG.IN_STORAGE('duna')]);
      assert.equal(storage.items.length, 1);
    });

    it('deve rejeitar mais de um parâmetro no ADD (TOO_MANY_PARAMS)', async () => {
      const testCtx = createTestContext(storage);
      await executeCommand(parseInput('ADD Duna, Neuromancer'), testCtx.context);

      assert.deepEqual(testCtx.errors, [ERROR_MSG.TOO_MANY_PARAMS('ADD')]);
    });

    it('deve cancelar o cadastro com :cancel sem salvar', async () => {
      const testCtx = createTestContext(storage, ['Duna', ':cancel']);
      await executeCommand(parseInput('ADD'), testCtx.context);

      assert.deepEqual(testCtx.logs, [ERROR_MSG.ACTION_CANCELED]);
      assert.equal(storage.items.length, 0);
    });
  });

  describe('Comando EDIT', () => {
    beforeEach(() => {
      storage = createMemoryStorage([
        {
          titulo: 'Duna',
          autor: 'Frank Herbert',
          editora: 'Aleph',
          paginas: '680',
          anoLeitura: '2026',
          dataLancamento: '1965',
        },
        {
          titulo: 'O Hobbit',
          autor: 'J. R. R. Tolkien',
          editora: 'HarperCollins',
          paginas: '310',
          anoLeitura: '2025',
          dataLancamento: '1937',
        },
      ]);
    });

    it('deve exigir parâmetro obrigatório e rejeitar excesso de parâmetros', async () => {
      const noParamCtx = createTestContext(storage);
      await executeCommand(parseInput('EDIT'), noParamCtx.context);
      assert.deepEqual(noParamCtx.errors, [ERROR_MSG.NO_PARAM('EDIT')]);

      const manyParamCtx = createTestContext(storage);
      await executeCommand(parseInput('EDIT Duna, O Hobbit'), manyParamCtx.context);
      assert.deepEqual(manyParamCtx.errors, [ERROR_MSG.TOO_MANY_PARAMS('EDIT')]);
    });

    it('deve manter valores com Enter, atualizar texto e limpar campo com -', async () => {
      const originalId = storage.items[1].id;
      const testCtx = createTestContext(storage, ['', 'Tolkien', '-', '320', '2026', '-']);

      await executeCommand(parseInput('EDIT o hobbit'), testCtx.context);

      assert.deepEqual(testCtx.logs, ['Livro atualizado.']);
      assert.equal(storage.items[1].id, originalId);
      assert.equal(storage.items[1].titulo, 'O Hobbit');
      assert.equal(storage.items[1].autor, 'Tolkien');
      assert.equal(storage.items[1].editora, '');
      assert.equal(storage.items[1].paginas, '320');
      assert.equal(storage.items[1].anoLeitura, '2026');
      assert.equal(storage.items[1].dataLancamento, '');
    });

    it('deve rejeitar renomeação para título já existente em outro livro', async () => {
      const testCtx = createTestContext(storage, ['duna']);
      await executeCommand(parseInput('EDIT O Hobbit'), testCtx.context);

      assert.deepEqual(testCtx.errors, [ERROR_MSG.IN_STORAGE('duna')]);
      assert.equal(storage.items[1].titulo, 'O Hobbit');
    });

    it('deve remover automaticamente quando todos os campos ficarem vazios (DELETED_NO_PARAM)', async () => {
      const testCtx = createTestContext(storage, ['-', '-', '-', '-', '-', '-']);
      await executeCommand(parseInput('EDIT Duna'), testCtx.context);

      assert.deepEqual(testCtx.logs, [ERROR_MSG.DELETED_NO_PARAM('Duna')]);
      assert.equal(storage.items.length, 1);
      assert.equal(storage.items[0].titulo, 'O Hobbit');
    });

    it('deve cancelar edição com :cancel mantendo dados originais', async () => {
      const testCtx = createTestContext(storage, ['Novo Título', ':cancel']);
      await executeCommand(parseInput('EDIT Duna'), testCtx.context);

      assert.deepEqual(testCtx.logs, [ERROR_MSG.ACTION_CANCELED]);
      assert.equal(storage.items[0].titulo, 'Duna');
    });
  });

  describe('Comandos SHOW, FILTER, INFO e DEL', () => {
    beforeEach(() => {
      storage = createMemoryStorage([
        {
          titulo: 'Duna',
          autor: 'Frank Herbert',
          editora: 'Aleph',
          paginas: '680',
          anoLeitura: '2026',
          dataLancamento: '1965',
        },
        {
          titulo: 'O Hobbit',
          autor: 'J. R. R. Tolkien',
          editora: 'HarperCollins',
          paginas: '310',
          anoLeitura: '15/03/2026',
          dataLancamento: '1937',
        },
        {
          titulo: 'Neuromancer',
          autor: 'William Gibson',
          editora: 'Aleph',
          paginas: '320',
          anoLeitura: '2025',
          dataLancamento: '1984',
        },
      ]);
    });

    it('SHOW sem argumentos deve avisar quando biblioteca estiver vazia', async () => {
      storage = createMemoryStorage([]);
      const testCtx = createTestContext(storage);

      await executeCommand(parseInput('SHOW'), testCtx.context);
      assert.deepEqual(testCtx.logs, [ERROR_MSG.EMPTY_LIBRARY]);
    });

    it('SHOW deve exibir apenas título e autor e suportar lote best-effort', async () => {
      const allCtx = createTestContext(storage);
      await executeCommand(parseInput('SHOW'), allCtx.context);
      assert.ok(allCtx.logs[0].includes('Duna'));
      assert.ok(allCtx.logs[0].includes('Frank Herbert'));
      assert.ok(allCtx.logs[0].includes('O Hobbit'));
      assert.ok(!allCtx.logs[0].includes('Aleph'));
      assert.ok(!allCtx.logs[0].includes('680'));
      assert.ok(!allCtx.logs[0].includes('2026'));
      assert.ok(!allCtx.logs[0].includes('1965'));

      const batchCtx = createTestContext(storage);
      await executeCommand(parseInput('SHOW duna, Inexistente'), batchCtx.context);
      assert.ok(batchCtx.logs[0].includes('Duna'));
      assert.ok(!batchCtx.logs[0].includes('O Hobbit'));
      assert.ok(!batchCtx.logs[0].includes('Aleph'));
      assert.deepEqual(batchCtx.errors, [ERROR_MSG.CONTENT_NOT_FOUND('Inexistente')]);
    });

    it('FILTER deve listar títulos por data de leitura ou nome de autor', async () => {
      const dateCtx = createTestContext(storage);
      await executeCommand(parseInput('FILTER 2026'), dateCtx.context);

      assert.deepEqual(dateCtx.logs, [
        'Livros encontrados para "2026":',
        '- Duna',
        '- O Hobbit',
      ]);

      const authorCtx = createTestContext(storage);
      await executeCommand(parseInput('filter william gibson'), authorCtx.context);

      assert.deepEqual(authorCtx.logs, [
        'Livros encontrados para "william gibson":',
        '- Neuromancer',
      ]);

      const partialAuthorCtx = createTestContext(storage);
      await executeCommand(parseInput('FILTER Tolkien'), partialAuthorCtx.context);

      assert.deepEqual(partialAuthorCtx.logs, [
        'Livros encontrados para "Tolkien":',
        '- O Hobbit',
      ]);

      const emptyResultCtx = createTestContext(storage);
      await executeCommand(parseInput('FILTER 2020'), emptyResultCtx.context);
      assert.deepEqual(emptyResultCtx.logs, [ERROR_MSG.NO_BOOKS_FOR_FILTER('2020')]);

      const noParamCtx = createTestContext(storage);
      await executeCommand(parseInput('FILTER'), noParamCtx.context);
      assert.deepEqual(noParamCtx.errors, [ERROR_MSG.NO_FILTER_PARAM('FILTER')]);

      const manyParamCtx = createTestContext(storage);
      await executeCommand(parseInput('FILTER 2025, 2026'), manyParamCtx.context);
      assert.deepEqual(manyParamCtx.errors, [ERROR_MSG.TOO_MANY_FILTER_PARAMS('FILTER')]);
    });

    it('INFO deve exibir detalhes do livro ou erro quando não encontrado', async () => {
      const foundCtx = createTestContext(storage);
      await executeCommand(parseInput('INFO o hobbit'), foundCtx.context);
      assert.equal(
        foundCtx.logs[0],
        [
          'Título: O Hobbit',
          'Autor: J. R. R. Tolkien',
          'Editora: HarperCollins',
          'Número de páginas: 310',
          'Ano de leitura: 15/03/2026',
          'Data de lançamento: 1937',
        ].join('\n')
      );

      const missingCtx = createTestContext(storage);
      await executeCommand(parseInput('INFO Fundação'), missingCtx.context);
      assert.deepEqual(missingCtx.errors, [ERROR_MSG.CONTENT_NOT_FOUND('Fundação')]);
    });

    it('DEL deve remover múltiplos livros em modo best-effort', async () => {
      const testCtx = createTestContext(storage);
      await executeCommand(parseInput('DEL duna, Inexistente, Duna'), testCtx.context);

      assert.deepEqual(testCtx.logs, ['Livro "Duna" removido.']);
      assert.deepEqual(testCtx.errors, [
        ERROR_MSG.CONTENT_NOT_FOUND('Inexistente'),
        ERROR_MSG.CONTENT_NOT_FOUND('Duna'),
      ]);
      assert.equal(storage.items.length, 2);
      assert.equal(storage.items[0].titulo, 'O Hobbit');
    });
  });

  describe('Comandos utilitários e erros gerais', () => {
    it('deve executar HELP, CLEAR, QUIT e reportar comando desconhecido', async () => {
      const testCtx = createTestContext(storage);

      await executeCommand(parseInput('HELP'), testCtx.context);
      await executeCommand(parseInput('CLEAR'), testCtx.context);
      await executeCommand(parseInput('QUIT'), testCtx.context);
      await executeCommand(parseInput('DESCONHECIDO'), testCtx.context);

      assert.ok(testCtx.logs[0].includes('ADD'));
      assert.equal(testCtx.cleared, true);
      assert.equal(testCtx.quitCalled, true);
      assert.deepEqual(testCtx.errors, [ERROR_MSG.UNKNOWN_COMMAND('DESCONHECIDO')]);
    });
  });
});
