import { randomUUID } from "node:crypto";

export class Book {
  constructor({ id = "", titulo = "", autor = "", editora = "" } = {}) {
    this.id = id || randomUUID();
    this.titulo = titulo;
    this.autor = autor;
    this.editora = editora;
  }

  isEmpty() {
    return this.titulo === '' && this.autor === '' && this.editora === '';
  }

  getNormalized() {
    return this.titulo.trim().toLowerCase();
  }
}