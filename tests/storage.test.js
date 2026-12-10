import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { Book } from '../src/models/Book.js';
import { loadBooks, saveBooks } from '../src/services/storageServices.js';

describe('Persistência de Livros (storageService)', () => {
  // O hook after garante que o arquivo JSON volte a ficar vazio ao terminar os testes
  after(async () => {
    await saveBooks([]);
  });

  it('deve salvar, carregar e hidratar um livro no armazenamento', async () => {
    // 1. Arrange (Preparar os dados)
    const livroOriginal = new Book({
      titulo: ' O Contrato Social ',
      autor: 'Rousseau',
      editora: 'Penguin',
    });

    // 2. Act (Executar a ação que queremos testar)
    await saveBooks([livroOriginal]);
    const livrosCarregados = await loadBooks();

    // 3. Assert (Verificar se o resultado bate com o esperado)
    assert.equal(livrosCarregados.length, 1);

    const livroRecuperado = livrosCarregados[0];
    assert.ok(livroRecuperado instanceof Book);
    assert.equal(livroRecuperado.id, livroOriginal.id);
    assert.equal(livroRecuperado.titulo, ' O Contrato Social ');
    assert.equal(livroRecuperado.autor, 'Rousseau');
    assert.equal(livroRecuperado.editora, 'Penguin');
    assert.equal(livroRecuperado.getNormalized(), 'o contrato social');
    assert.equal(livroRecuperado.isEmpty(), false);
  });
});