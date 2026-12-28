# 📚 OPENLIB

Uma biblioteca pessoal rápida, leve e interativa que roda direto no terminal. Use o **OPENLIB** para catalogar, consultar, filtrar, editar e organizar suas leituras localmente, sem precisar de internet ou configurações complexas.

- **Privacidade total**: seus dados ficam salvos localmente no seu computador.
- **Fácil de usar**: escolha entre digitar comandos rápidos ou navegar pelo **menu interativo com setas** (`MENU`).
- **Visual agradável**: interface colorida com banner, indicadores de carregamento e confirmações de segurança.
- **Pronto para usar**: disponível como executável pronto para **Windows**, **Linux** e **macOS** (sem precisar instalar Node.js) ou via código-fonte.

---

## 🚀 Instalação

### Opção 1: Executável pronto (Recomendado — sem instalar Node.js)

Baixe a versão mais recente na página de [**Releases no GitHub**](https://github.com/FeMolz/biblioteca-cli/releases):

#### Windows (x64)
1. Baixe o arquivo `openlib-windows-x64.exe`.
2. Dê um duplo clique no arquivo ou execute pelo PowerShell / Prompt de Comando:
   ```powershell
   .\openlib-windows-x64.exe
   ```
   > **Dica:** para rodar digitando apenas `openlib` de qualquer pasta, renomeie o arquivo para `openlib.exe` e adicione a pasta onde ele está ao `PATH` do Windows.

#### Linux (x64)
1. Baixe o arquivo `openlib-linux-x64.tar.gz`.
2. Extraia e execute no terminal:
   ```bash
   tar -xzf openlib-linux-x64.tar.gz
   chmod +x openlib
   ./openlib
   ```
   > **Dica:** para executar de qualquer pasta, mova o binário para `/usr/local/bin`:
   > ```bash
   > sudo mv openlib /usr/local/bin/openlib
   > ```

#### macOS (Apple Silicon / arm64)
1. Baixe o arquivo `openlib-macos-arm64.tar.gz`.
2. Extraia e execute no terminal:
   ```bash
   tar -xzf openlib-macos-arm64.tar.gz
   chmod +x openlib
   ./openlib
   ```
   > **Nota:** caso o macOS bloqueie a primeira execução por ser um aplicativo baixado da internet, permita a execução em **Ajustes do Sistema → Privacidade e Segurança** ou remova a quarentena com `xattr -d com.apple.quarantine ./openlib`.

*(Cada release também inclui um arquivo `checksums.txt` com hashes SHA-256 para verificação opcional dos downloads.)*

---

### Opção 2: Instalação via Node.js (Código-fonte)

Se você já usa Node.js e prefere instalar o comando globalmente a partir do repositório:

**Pré-requisitos:** [Node.js](https://nodejs.org/) (versão 22 ou superior recomendada) e [Git](https://git-scm.com/).

1. Clone o repositório e entre na pasta do projeto:
   ```bash
   git clone https://github.com/FeMolz/biblioteca-cli.git
   cd biblioteca-cli
   ```
2. Instale as dependências e registre o comando globalmente:
   ```bash
   npm install
   npm link
   ```
3. Abra o terminal em qualquer pasta e inicie o programa:
   ```bash
   openlib
   ```
   *(Você também pode iniciar digitando `OPENLIB`.)*

---

## 📖 Primeiros passos

Ao abrir o OPENLIB, você verá o banner inicial e o prompt `openlib> `.

### Modo mais fácil: Menu interativo (`MENU`)
Se preferir não decorar comandos, digite `MENU` e pressione Enter. Você poderá navegar pelas opções usando as **setas do teclado** e **Enter** (pressione `Ctrl+C` a qualquer momento para voltar ao prompt).

### Usando comandos diretos
Os comandos não diferenciam maiúsculas de minúsculas. Veja um exemplo de sessão:

```text
openlib> ADD
Título: Duna
Autor: Frank Herbert
Editora: Aleph
Número de páginas: 680
Ano de leitura: 2026
Data de lançamento: 1965
Livro cadastrado.

openlib> ADD O Hobbit
Autor: J. R. R. Tolkien
Editora: HarperCollins
Número de páginas:
Ano de leitura:
Data de lançamento:
Livro cadastrado.

openlib> SHOW
Título    Autor
Duna      Frank Herbert
O Hobbit  J. R. R. Tolkien

openlib> FILTER 2026
Livros encontrados para "2026":
- Duna

openlib> FILTER Frank Herbert
Livros encontrados para "Frank Herbert":
- Duna

openlib> INFO O Hobbit
Título: O Hobbit
Autor: J. R. R. Tolkien
Editora: HarperCollins
Número de páginas: -
Ano de leitura: -
Data de lançamento: -

openlib> EDIT O Hobbit
Título [O Hobbit]:
Autor [J. R. R. Tolkien]: Tolkien
Editora [HarperCollins]: -
Número de páginas []: 310
Ano de leitura []: 2026
Data de lançamento []: 1937
Livro atualizado.

openlib> DEL O Hobbit
? Remover "O Hobbit"? Yes
Livro "O Hobbit" removido.

openlib> QUIT
```

### Dicas rápidas
- **Campos opcionais (`ADD`)**: apenas o **Título** é obrigatório. Pressione **Enter** para pular qualquer outro campo.
- **Edição (`EDIT`)**: pressione **Enter** para manter o valor atual ou digite **`-`** para apagar o conteúdo de um campo. Se todos os campos ficarem vazios, o livro é removido automaticamente.
- **Cancelar a qualquer momento**: digite **`:cancel`** durante qualquer pergunta para cancelar a operação sem salvar.
- **Vários livros de uma vez**: `SHOW` e `DEL` aceitam vários títulos separados por vírgula (ex.: `SHOW Duna, O Hobbit`).

---

## ⚡ Guia rápido de comandos

| Comando | O que faz | Exemplo |
| --- | --- | --- |
| `MENU` | Abre o menu interativo guiado por setas. | `MENU` |
| `ADD` | Cadastra um novo livro. | `ADD` ou `ADD O Hobbit` |
| `SHOW` | Lista todo o acervo ou busca títulos específicos. | `SHOW` ou `SHOW Duna, O Hobbit` |
| `FILTER` | Filtra títulos por ano/data de leitura ou nome do autor. | `FILTER 2026` ou `FILTER Tolkien` |
| `INFO` | Exibe todos os detalhes de um livro. | `INFO Duna` |
| `EDIT` | Edita os dados de um livro cadastrado. | `EDIT Duna` |
| `DEL` | Remove um ou mais livros (com confirmação no terminal interativo). | `DEL O Hobbit` |
| `HELP` | Exibe a ajuda com todos os comandos. | `HELP` |
| `CLEAR` | Limpa a tela do terminal. | `CLEAR` |
| `QUIT` | Encerra o OPENLIB. | `QUIT` |

---

## 💾 Onde meus livros ficam salvos?

O OPENLIB salva seu acervo automaticamente em um arquivo `books.json` dentro da pasta de dados do seu usuário:

- **Windows**: `%LOCALAPPDATA%\openlib\books.json`
- **Linux**: `~/.local/share/openlib/books.json` (ou `$XDG_DATA_HOME/openlib/books.json`)
- **macOS**: `~/Library/Application Support/openlib/books.json`

Se quiser salvar seu acervo em outra pasta (por exemplo, para backup ou sincronização), defina a variável de ambiente `OPENLIB_DATA_DIR` apontando para o diretório desejado.

---

## 🗑️ Desinstalação

- **Se usou o executável pronto**: basta apagar o arquivo executável baixado.
- **Se instalou via `npm link`**: execute na pasta do projeto:
  ```bash
  npm unlink -g
  ```
- **Para apagar também o seu acervo**: remova a pasta `openlib` no caminho de dados do seu sistema (indicado na seção anterior).

---

## 🛠️ Documentação para desenvolvedores

Tem interesse em contribuir, rodar os testes, gerar executáveis ou entender como o OPENLIB funciona por dentro? Acesse os guias especializados:

- [**Guia de Desenvolvimento (docs/DEV.md)**](docs/DEV.md) — configuração do ambiente, execução de testes, geração de binários (Node SEA), fluxo de releases e referência detalhada dos comandos.
- [**Arquitetura do Sistema (docs/ARCHITECTURE.md)**](docs/ARCHITECTURE.md) — estrutura de módulos, fluxo de dados, modelo de domínio, catálogo de erros, persistência atômica multiplataforma e empacotamento.
