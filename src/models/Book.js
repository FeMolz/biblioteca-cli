import { randomUUID } from 'node:crypto';

export class Book {
  constructor({
    id = '',
    titulo = '',
    autor = '',
    editora = '',
    paginas = '',
    anoLeitura = '',
    dataLancamento = '',
  } = {}) {
    this.id = id ? String(id) : randomUUID();
    this.titulo = String(titulo ?? '');
    this.autor = String(autor ?? '');
    this.editora = String(editora ?? '');
    this.paginas = String(paginas ?? '');
    this.anoLeitura = String(anoLeitura ?? '');
    this.dataLancamento = String(dataLancamento ?? '');
  }

  isEmpty() {
    return (
      this.titulo.trim() === '' &&
      this.autor.trim() === '' &&
      this.editora.trim() === '' &&
      this.paginas.trim() === '' &&
      this.anoLeitura.trim() === '' &&
      this.dataLancamento.trim() === ''
    );
  }

  getNormalized() {
    return this.titulo.trim().toLowerCase();
  }
}
