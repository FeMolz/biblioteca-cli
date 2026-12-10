# 📚 OPENLIB

Uma biblioteca pessoal rápida e leve que roda direto no terminal. Use o OPENLIB para catalogar, consultar, editar e organizar suas leituras localmente, sem precisar de internet ou configurações complexas.

- Leve, sem dependências pesadas.
- Seus dados ficam locais e privados.
- Interface interativa simples e rápida.
- Acesso pelo terminal de qualquer pasta após a instalação global.

## 🧰 Pré-requisitos

- Node.js (versão 18 ou superior recomendada).
- Git.

## 🚀 Instalação global

1. Clone o repositório e entre na pasta do projeto. O endereço abaixo corresponde ao repositório atual; se ele for renomeado para `OPENLIB`, ajuste o link para `https://github.com/FeMolz/OPENLIB.git`.

   ```bash
   git clone https://github.com/FeMolz/biblioteca-cli.git
   cd biblioteca-cli
   ```

2. Registre o comando globalmente:

   ```bash
   npm link
   ```

3. Abra uma nova janela do CMD, PowerShell ou Terminal e inicie o programa:

   ```text
   OPENLIB
   ```

   O comando não depende da pasta atual do terminal.

> **Atenção:** nesta cópia do repositório, a CLI ainda não está disponível como comando executável. `npm link` sozinho não habilita `OPENLIB`; os exemplos a seguir descrevem a interface prevista para a V1.

## 📖 Primeiros passos

Ao iniciar, você verá o prompt `openlib> `. Digite um comando e pressione Enter. Nos exemplos abaixo, as linhas de prompt e resposta representam uma sessão interativa:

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

openlib> INFO O Hobbit
Título: O Hobbit
Autor: J. R. R. Tolkien
Editora: HarperCollins

openlib> EDIT O Hobbit
Título [O Hobbit]:
Autor [J. R. R. Tolkien]: Tolkien
Editora [HarperCollins]: -
Livro atualizado.

openlib> ADD
Título: :cancel
Operação cancelada.

openlib> DEL O Hobbit
Livro "O Hobbit" removido.

openlib> QUIT
```

Durante a edição, pressione **Enter** para manter o valor atual ou digite **-** para apagar o campo. Para interromper qualquer ação durante uma pergunta, digite `:cancel`; você volta ao prompt sem salvar aquela alteração.

## ⚡ Guia rápido de comandos

| Comando | O que faz | Exemplo |
| --- | --- | --- |
| `ADD` | Adiciona um livro; sem título na linha, pergunta título, autor e editora. | `ADD` ou `ADD O Hobbit` |
| `SHOW` | Lista o acervo ou procura livros pelo título. | `SHOW` ou `SHOW Duna` |
| `INFO` | Mostra os detalhes de um livro. | `INFO O Hobbit` |
| `EDIT` | Edita um livro cadastrado. | `EDIT O Hobbit` |
| `DEL` | Remove um ou mais livros. | `DEL O Hobbit` |
| `HELP` | Exibe a ajuda dos comandos. | `HELP` |
| `CLEAR` | Limpa a tela do terminal. | `CLEAR` |
| `QUIT` | Fecha o OPENLIB. | `QUIT` |

`SHOW` e `DEL` aceitam vários livros de uma vez, separados por vírgula. Por exemplo: `SHOW Duna, Neuromancer`.

## 🛠️ Para desenvolvedores

Para conhecer a arquitetura ou contribuir com o projeto, consulte [docs/DEV.md](docs/DEV.md) e [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## 🗑️ Desinstalação

Para remover o comando global, execute na pasta do projeto:

```bash
npm unlink -g
```

Isso remove o link global, mas não apaga os arquivos do projeto nem o acervo local. Se também quiser remover o acervo, apague a pasta `data/` do projeto.
