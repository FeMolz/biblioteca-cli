# Guia de Desenvolvimento — OPENLIB

> Procurando o guia rápido de instalação e uso? Volte ao [README principal](../README.md).  
> Procurando a especificação técnica e arquitetural? Consulte [docs/ARCHITECTURE.md](ARCHITECTURE.md).

Este guia reúne tudo o que desenvolvedores e contribuidores precisam para configurar o ambiente local, executar testes, gerar executáveis standalone (Node SEA) e acompanhar o processo de release do **OPENLIB**.

---

## 🧰 Requisitos e Stack

- **Node.js 22+** (LTS recomendado — necessário para `node --test` e geração de binários com Node SEA).
- **npm** (incluído no Node.js) e **Git**.
- **JavaScript (ES Modules)** com `"type": "module"` em `package.json`.

### Dependências principais
- **Interface e UX no terminal**: `chalk`, `gradient-string`, `figlet`, `chalk-animation`, `nanospinner`, `inquirer`.
- **Empacotamento (devDependencies)**: `esbuild` (bundle CJS) e `postject` (injeção do blob SEA).

---

## ⚙️ Configuração do ambiente local

1. Clone o repositório e instale as dependências:
   ```bash
   git clone https://github.com/FeMolz/biblioteca-cli.git
   cd biblioteca-cli
   npm install
   ```

2. Execute diretamente sem instalar globalmente:
   ```bash
   node main.js
   ```

3. (Opcional) Registre o binário globalmente para testar os comandos `openlib` e `OPENLIB` de qualquer diretório:
   ```bash
   npm link
   ```
   Para remover o link global depois:
   ```bash
   npm unlink -g
   ```

### Isolando dados durante o desenvolvimento

Por padrão, o OPENLIB grava `books.json` no diretório de dados do usuário do sistema operacional (`%LOCALAPPDATA%\openlib`, `~/.local/share/openlib` ou `~/Library/Application Support/openlib`).

Para desenvolver ou testar sem alterar sua biblioteca pessoal, defina `OPENLIB_DATA_DIR`:

- **PowerShell (Windows):**
  ```powershell
  $env:OPENLIB_DATA_DIR = ".\data"
  node main.js
  ```
- **Bash / Zsh (Linux/macOS):**
  ```bash
  OPENLIB_DATA_DIR=./data node main.js
  ```

*(A pasta `data/` está listada no `.gitignore` para evitar versionamento acidental de dados locais.)*

---

## 🧪 Testes automatizados

O projeto utiliza o test runner nativo do Node.js (`node --test`). Para executar toda a suíte:

```bash
npm test
```

### Cobertura dos arquivos de teste (`tests/`)

| Arquivo | Escopo testado |
| --- | --- |
| `tests/parser.test.js` | Tokenização, normalização de comandos, listas separadas por vírgula e validação de argumentos vazios. |
| `tests/bookController.test.js` | Regras de negócio de `ADD`, `EDIT`, `SHOW`, `FILTER`, `INFO`, `DEL`, `MENU`, `HELP`, `CLEAR`, `QUIT` e cancelamento (`:cancel`). |
| `tests/storage.test.js` | Leitura/escrita atômica, hidratação de `Book`, criação automática em `ENOENT`, resolução multiplataforma (`OPENLIB_DATA_DIR`, Windows/macOS/Linux) e tratamento de erros de permissão/corrupção. |
| `tests/cli.test.js` | Fluxo ponta a ponta do REPL (`runCli`), pipes não interativos e encerramento limpo. |
| `tests/theme.test.js` | Estilização ANSI com `chalk`/`gradient-string` e fallback limpo quando cores estão desativadas. |
| `tests/effects.test.js` | Banner ASCII (`figlet`), animações (`chalk-animation`) e spinners (`nanospinner`) em modos interativo e não interativo. |

---

## 📦 Build de executável standalone (Node SEA)

O OPENLIB gera executáveis independentes usando **Node.js Single Executable Applications (SEA)**, configurados em `sea-config.json` e automatizados por `scripts/build-sea.mjs`.

Para gerar o binário para o seu sistema operacional atual:

```bash
npm run build:sea
```

### Etapas do build (`scripts/build-sea.mjs`)
1. Empacota `main.js` e todas as dependências em um bundle CommonJS (`dist/openlib.cjs`) com `esbuild`.
2. Gera o blob SEA (`dist/sea-prep.blob`) via `node --experimental-sea-config sea-config.json`.
3. Copia o executável local do Node.js para `dist/openlib.exe` (Windows) ou `dist/openlib` (Linux/macOS).
4. Remove a assinatura original do binário do Node (`signtool.exe` no Windows; `codesign` no macOS) e injeta o blob `NODE_SEA_BLOB` com `postject`.
5. Aplica assinatura ad-hoc no macOS (`codesign --sign -`) ou permissão executável no Linux (`chmod 755`).

> **Nota para Windows:** em builds locais, se o `signtool.exe` (Windows SDK) não estiver instalado, o script emite um aviso e continua. Para exigir a remoção da assinatura (como no CI), passe a flag `--require-unsign`:
> ```bash
> node scripts/build-sea.mjs --require-unsign
> ```

---

## 🚀 Pipeline de CI e Releases

O workflow [`.github/workflows/release.yml`](../.github/workflows/release.yml) automatiza testes, builds multiplataforma e publicação de releases no GitHub:

- **Gatilhos**: push de tags no formato `v*` (ex.: `v1.0.0`) ou execução manual (`workflow_dispatch`).
- **Job `test`**: executa `npm ci` e `npm test` em `ubuntu-latest` com Node.js 22.
- **Job `build`**: compila e faz smoke test (usando `OPENLIB_DATA_DIR` temporário) para:
  - `windows-x64` → `openlib-windows-x64.exe`
  - `linux-x64` → `openlib-linux-x64.tar.gz`
  - `macos-arm64` → `openlib-macos-arm64.tar.gz`
- **Job `release`** (apenas em tags `v*`): gera `checksums.txt` (SHA-256) e publica a GitHub Release com notas automáticas.

---

## 📋 Referência de comandos da CLI

Os nomes de comandos são case-insensitive. Comparações de título usam `trim().toLowerCase()`, preservando a grafia original no JSON.

| Comando | Sintaxe | Comportamento |
| --- | --- | --- |
| `MENU` | `MENU` | Abre o menu interativo guiado com `inquirer` (disponível apenas em terminais TTY). |
| `ADD` | `ADD` ou `ADD <título>` | Cadastra um livro. Apenas `Título` é obrigatório; `Autor`, `Editora`, `Número de páginas`, `Ano de leitura` e `Data de lançamento` são opcionais (Enter salva como `""`). |
| `EDIT` | `EDIT <título>` | Edita os 6 campos em sequência. Enter mantém o valor atual; `-` limpa o campo. Se todos os 6 campos ficarem vazios, remove o livro automaticamente. |
| `SHOW` | `SHOW` ou `SHOW <t1>, <t2>...` | Lista todos os livros (`Título` e `Autor`) ou exibe os títulos solicitados em modo *best-effort*. |
| `FILTER` | `FILTER <ano/data\|autor>` | Lista títulos que correspondam ao ano/data de leitura (exato, `*/<valor>` ou `<valor>-*`) ou contenham o trecho no nome do autor. |
| `INFO` | `INFO <título>` | Exibe todos os 6 campos do livro (campos vazios são exibidos como `-`). |
| `DEL` | `DEL <t1>, <t2>...` | Remove um ou mais livros em modo *best-effort*. Em terminais interativos (TTY), solicita confirmação antes de remover cada item. |
| `HELP` | `HELP` | Exibe a lista de comandos e dicas de uso. |
| `CLEAR` | `CLEAR` | Limpa a tela do terminal (e redesenha o banner em modo interativo). |
| `QUIT` | `QUIT` | Encerra a sessão do REPL. |

### Controles especiais e comportamento em pipes
- Em qualquer prompt de campo (`ADD`/`EDIT`), `:cancel` cancela a operação sem persistir alterações.
- Quando `stdin`/`stdout` não são TTY (ex.: redirecionamento/pipes ou testes automatizados), o OPENLIB desativa animações, spinners, banner automático e confirmações interativas de `DEL`, mantendo a saída previsível para automação.

---

## 🏛️ Próximo passo

Para detalhes sobre o desenho de camadas, estrutura de pastas, catálogo de erros e estratégia de persistência atômica, consulte [docs/ARCHITECTURE.md](ARCHITECTURE.md).
