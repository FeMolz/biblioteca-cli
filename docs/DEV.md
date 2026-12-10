# OPENLIB

Biblioteca pessoal local operada pelo terminal. O OPENLIB cadastra, consulta, edita e remove livros em um arquivo JSON no próprio projeto. É desenvolvido em JavaScript com ES Modules e Node.js, sem dependências externas.

## Requisitos

- Node.js com suporte a ES Modules e `node:readline/promises`.
- npm, incluído na instalação do Node.js.

## Instalação global para desenvolvimento

Clone o repositório, acesse a pasta do projeto e crie o link global do npm:

```bash
git clone https://github.com/FeMolz/biblioteca-cli.git
cd biblioteca-cli
npm link
```

Depois, inicie o programa pelo terminal:

```bash
openlib
```

O programa abre uma sessão interativa com o prompt `openlib> `. Os dados são locais e ficam em `data/livros.json`; o diretório `data/` não deve ser versionado. Para remover o link global, execute `npm unlink -g` na pasta do projeto.

## Comandos

Os nomes dos comandos não diferenciam maiúsculas de minúsculas. Títulos são comparados sem diferenciar caixa e ignorando espaços no início e no fim; a grafia original é mantida no armazenamento.

| Comando | Uso | Descrição |
| --- | --- | --- |
| `ADD` | `ADD` ou `ADD <título>` | Cadastra um livro. Sem título na linha, solicita título, autor e editora; com título, solicita autor e editora. |
| `EDIT` | `EDIT <título>` | Edita um livro campo a campo. Enter preserva o valor; `-` limpa o campo. |
| `SHOW` | `SHOW` ou `SHOW <título1>, <título2>` | Lista todos os livros ou consulta os títulos informados. |
| `DEL` | `DEL <título1>, <título2>` | Remove um ou mais livros. |
| `INFO` | `INFO <título>` | Exibe os detalhes de um livro. |
| `HELP` | `HELP` | Exibe ajuda e sintaxe dos comandos. |
| `CLEAR` | `CLEAR` | Limpa a tela do terminal. |
| `QUIT` | `QUIT` | Encerra a sessão. |

### Exemplos no terminal

```text
openlib> ADD
Título: Duna
Autor: Frank Herbert
Editora: Aleph
Livro cadastrado.

openlib> ADD O Hobbit
Autor: J. R. R. Tolkien
Editora: HarperCollins
Livro cadastrado.

openlib> SHOW
Título       Autor             Editora
Duna         Frank Herbert     Aleph
O Hobbit     J. R. R. Tolkien  HarperCollins

openlib> SHOW duna, O Hobbit
openlib> INFO Duna
Título: Duna
Autor: Frank Herbert
Editora: Aleph

openlib> EDIT Duna
Título [Duna]:
Autor [Frank Herbert]: Frank Herbert
Editora [Aleph]: -
Livro atualizado.

openlib> DEL Duna, Livro inexistente
Livro "Duna" removido.
Livro "Livro inexistente" não encontrado.

openlib> HELP
openlib> CLEAR
openlib> QUIT
```

`SHOW` sem argumentos exibe o acervo completo. `SHOW` e `DEL` aceitam listas separadas por vírgula e processam os títulos encontrados mesmo se outros itens da lista não existirem. Campos de autor e editora podem ficar vazios. `ADD` cadastra um livro por vez.

Durante qualquer pergunta interativa, digite `:cancel` para abandonar a operação sem salvar e voltar ao prompt. Em `EDIT`, se título, autor e editora ficarem vazios ao salvar, o livro é removido automaticamente.

## Arquitetura

Consulte [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) para a arquitetura, o modelo de dados, o fluxo de execução e as regras detalhadas da V1.
