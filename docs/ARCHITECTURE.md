# Arquitetura — OPENLIB

> Procurando o guia de uso para usuários finais? Consulte o [README principal](../README.md).  
> Procurando instruções de setup, testes e build? Consulte [docs/DEV.md](DEV.md).

## Visão geral e escopo

O **OPENLIB** é uma aplicação CLI interativa para gerenciamento de biblioteca pessoal com persistência local em JSON. Desenvolvido em JavaScript (ES Modules) sobre Node.js, combina uma arquitetura em camadas inspirada em MVC — com fluxo de dados unidirecional e separação estrita de responsabilidades — a uma camada de interface rica para terminais interativos (TTY) e empacotamento como executável standalone via **Node.js Single Executable Applications (SEA)**.

## Estrutura do projeto

```text
.
|-- .github/
|   `-- workflows/
|       `-- release.yml        # Pipeline de CI, build SEA multiplataforma e GitHub Releases
|-- docs/
|   |-- ARCHITECTURE.md        # Esta especificação arquitetural
|   `-- DEV.md                 # Guia de desenvolvimento, testes e build
|-- scripts/
|   `-- build-sea.mjs          # Automação do build de executável standalone (esbuild + SEA + postject)
|-- src/
|   |-- cli/
|   |   |-- effects.js         # Banner ASCII (figlet), animações (chalk-animation) e spinners (nanospinner)
|   |   |-- interactive.js     # Menu guiado e confirmações interativas (inquirer) + detecção de TTY
|   |   |-- parser.js          # Tokenização, normalização de comandos e listas por vírgula
|   |   `-- theme.js           # Paleta de cores e gradientes (chalk + gradient-string)
|   |-- constants/
|   |   `-- errors.js          # Catálogo imutável de mensagens de erro e avisos (Object.freeze)
|   |-- controllers/
|   |   `-- bookController.js  # Regras de negócio, validações e orquestração dos comandos
|   |-- models/
|   |   `-- Book.js            # Entidade de domínio Book (id UUIDv4, normalização e verificação de vazio)
|   `-- services/
|       `-- storageServices.js # Persistência assíncrona atômica e resolução multiplataforma de caminhos
|-- tests/                     # Suíte de testes unitários e de integração (node --test)
|-- main.js                    # Entry point (shebang, REPL, coordenação TTY/SEA e tratamento de erros críticos)
|-- package.json               # Metadados, binários (openlib/OPENLIB), scripts e dependências
`-- sea-config.json            # Configuração do blob Node SEA
```

### Responsabilidade dos módulos

| Componente | Responsabilidade |
| --- | --- |
| `main.js` | Entry point executável (`#!/usr/bin/env node`). Detecta execução direta e modo SEA (`process.getBuiltinModule('sea')`), inicializa o REPL `openlib> ` com suporte a terminal interativo e pipes, gerencia a suspensão do `readline` ao delegar `stdin` ao `inquirer` e trata erros críticos de armazenamento (`StorageError`). |
| `src/cli/parser.js` | Separa comando e argumentos, normaliza o comando para maiúsculas (case-insensitive) e faz parsing de listas delimitadas por vírgula, reportando argumentos vazios (`EMPTY_ARG_IN_LIST`). |
| `src/cli/interactive.js` | Implementa o comando `MENU` (`select`, `checkbox`, `input`, `confirm`) e confirmações de remoção via `inquirer`. Reutiliza `executeCommand` para manter todas as regras de negócio centralizadas no controller. |
| `src/cli/theme.js` | Encapsula estilos ANSI (`chalk`) e gradientes (`gradient-string`) respeitando a detecção automática de suporte a cores do terminal (`chalkInstance.level > 0`). |
| `src/cli/effects.js` | Gera o banner ASCII (`figlet` com fonte `Standard` embutida para compatibilidade com SEA), executa animações curtas (`chalk-animation`) e spinners (`nanospinner`) apenas em terminais interativos. |
| `src/controllers/bookController.js` | Valida parâmetros, aplica regras de negócio (unicidade de título, edição campo a campo, remoção automática de registro vazio, filtros e política *best-effort*), coordena `Book` e `storageServices` e formata a saída para o terminal. |
| `src/models/Book.js` | Modela um livro com `id` (UUIDv4 via `node:crypto`) e seis campos textuais, expondo `isEmpty()` e `getNormalized()`. |
| `src/services/storageServices.js` | Resolve o caminho gravável de `books.json` por sistema operacional (ou `OPENLIB_DATA_DIR`), lê/hidrata registros em instâncias de `Book`, inicializa o arquivo em `ENOENT` e persiste alterações de forma atômica. |
| `src/constants/errors.js` | Expõe o catálogo congelado (`Object.freeze`) de mensagens de erro, validação e avisos de fluxo. |

## Fluxo de dados

```text
+------------------------------------------+
| Terminal (Input: REPL ou MENU interativo)|
+--------------------+---------------------+
                     | linha de comando / respostas interativas
                     v
+------------------------------------------+
| CLI Layer (parser, interactive, theme,   |
| effects)                                 |
+--------------------+---------------------+
                     | { command, args } + contexto (rl, ui, theme, storage)
                     v
+------------------------------------------+
| Controller (bookController)              | validações e regras de negócio
+--------------------+---------------------+
                     |
                     v
+------------------------------------------+
| Model (Book)                             | identidade e normalização de domínio
+--------------------+---------------------+
                     |
                     v
+------------------------------------------+
| StorageService (storageServices)         | leitura/escrita atômica assíncrona
+--------------------+---------------------+
                     |
                     v
+------------------------------------------+
| books.json (diretório do usuário / ENV)  | persistência local
+------------------------------------------+
```

O parser não conhece regras de persistência, o `interactive.js` delega a execução de volta ao `bookController`, e o serviço de armazenamento não decide regras de negócio. As dependências (`storage`, `logger`, `theme`, `ui`, `rl`) são injetáveis em `runCli` e `executeCommand`, facilitando testes isolados.

## Modelo de dados e identidade

Cada livro persistido no array JSON contém exatamente sete campos:

```json
{
  "id": "UUIDv4",
  "titulo": "String",
  "autor": "String",
  "editora": "String",
  "paginas": "String",
  "anoLeitura": "String",
  "dataLancamento": "String"
}
```

- `id`: gerado automaticamente via `randomUUID()` de `node:crypto` quando ausente. Funciona como chave primária interna, permitindo renomear títulos na edição sem perder a identidade do registro.
- `titulo`: único campo obrigatório para cadastro. Os cinco campos opcionais (`autor`, `editora`, `paginas`, `anoLeitura`, `dataLancamento`) são armazenados como `""` quando omitidos.
- `Book.getNormalized()`: retorna `titulo.trim().toLowerCase()`, usado em buscas e checagens de duplicidade sem alterar a grafia original salva no JSON.
- `Book.isEmpty()`: retorna `true` quando todos os seis campos de conteúdo estão vazios após `trim()`, acionando a remoção automática no fluxo de `EDIT`.

## Inicialização, REPL e modo interativo (TTY vs. não-TTY)

- **Detecção de terminal interativo**: `isInteractiveTerminal(input, output)` verifica `Boolean(input?.isTTY && output?.isTTY)`.
- **Em modo interativo (TTY)**:
  - Exibe o banner ASCII (`figlet` + gradiente) e uma breve animação de boas-vindas ao iniciar, e uma animação de despedida ao sair com `exitCode === 0`.
  - Exibe spinners (`nanospinner`) em operações de leitura/gravação.
  - Habilita o comando `MENU` e confirmações interativas no `DEL`.
  - Antes de invocar prompts do `inquirer` (`MENU` ou confirmação de `DEL`), `main.js` suspende a interface `readline` (`prompt.suspend()`) para evitar conflito de leitura no `stdin`, recriando-a automaticamente na próxima pergunta do REPL.
- **Em modo não interativo (pipes, redirecionamento, CI e testes)**:
  - Animações, spinners, banner automático e confirmações de `DEL` são desativados.
  - `createPromptInterface` mantém uma fila de linhas (`lineQueue`) para processar entradas em lote enviadas via pipe sem perder linhas.
- **Cancelamento**: em qualquer prompt sequencial (`ADD`/`EDIT`), `:cancel` (ou `AbortError`/`ERR_USE_AFTER_CLOSE`) interrompe a operação sem salvar alterações. No `MENU`, `Ctrl+C` (`ExitPromptError`) retorna ao menu ou ao prompt `openlib> `.

## Especificação dos comandos

| Comando | Parâmetros | Comportamento |
| --- | --- | --- |
| `MENU` | Nenhum | Abre o menu interativo com setas (`inquirer`) em terminais TTY; em modo não-TTY exibe aviso. |
| `ADD` | Opcional: `<título>` | Sem parâmetro, solicita título e os 5 campos opcionais. Com título, valida unicidade antes dos prompts opcionais. Rejeita mais de um parâmetro (`TOO_MANY_PARAMS`) e título vazio (`MISSING_REQUIRED_FIELD`). |
| `EDIT` | Obrigatório: `<título>` | Localiza o livro e solicita os 6 campos em sequência exibindo o valor atual. Enter mantém; `-` limpa (`""`). Rejeita título duplicado em outro livro (`IN_STORAGE`) e título vazio se ainda houver outros campos preenchidos (`MISSING_REQUIRED_FIELD`). Se todos os 6 campos ficarem vazios, remove o registro (`DELETED_NO_PARAM`). |
| `SHOW` | Opcional: `<t1>, <t2>, ...` | Sem parâmetros, exibe tabela (`Título` e `Autor`) com todo o acervo ou `EMPTY_LIBRARY`. Com parâmetros, exibe os encontrados e reporta os ausentes em modo *best-effort*. |
| `FILTER` | Obrigatório: `<ano/data\|autor>` | Aceita exatamente um critério (`NO_FILTER_PARAM` / `TOO_MANY_FILTER_PARAMS`). Combina correspondência de data de leitura (igualdade, sufixo `/<critério>` ou prefixo `<critério>-`) e busca parcial no autor (case-insensitive). |
| `INFO` | Obrigatório: `<título>` | Exibe todos os 6 campos do livro localizado (campos vazios renderizados como `-`). |
| `DEL` | Obrigatório: `<t1>, <t2>, ...` | Remove os títulos encontrados em modo *best-effort*. Em terminais TTY (fora do fluxo do `MENU`, que já confirma o lote), solicita confirmação antes de remover cada livro. |
| `HELP` | Nenhum | Exibe lista formatada de comandos e dica do `:cancel`. |
| `CLEAR` | Nenhum | Limpa a tela do terminal e, em modo interativo, redesenha o banner. |
| `QUIT` | Nenhum | Encerra o loop do REPL e fecha a interface de leitura. |

### Política de lotes (*best-effort*)

Nos comandos `SHOW` e `DEL`, cada título válido da lista separada por vírgulas é processado independentemente. Títulos ausentes emitem `CONTENT_NOT_FOUND` sem abortar o restante do lote. Erros sintáticos na lista (ex.: `DEL Livro A, , Livro B` ou vírgula sobrando) são barrados no parser com `EMPTY_ARG_IN_LIST`.

## Catálogo de erros e avisos

Definido em `src/constants/errors.js` e congelado com `Object.freeze`:

| Código | Categoria | Condição |
| --- | --- | --- |
| `UNKNOWN_COMMAND` | Sintaxe | Comando não reconhecido. |
| `NO_PARAM` | Sintaxe | `EDIT`, `DEL` ou `INFO` invocado sem parâmetros obrigatórios. |
| `NO_FILTER_PARAM` | Sintaxe | `FILTER` invocado sem critério de filtro. |
| `TOO_MANY_PARAMS` | Sintaxe | Mais de um parâmetro enviado para `ADD`, `EDIT` ou `INFO`. |
| `TOO_MANY_FILTER_PARAMS` | Sintaxe | Mais de um critério enviado para `FILTER`. |
| `EMPTY_ARG_IN_LIST` | Sintaxe | Argumento vazio detectado em lista separada por vírgulas. |
| `IN_STORAGE` | Domínio | Cadastro ou renomeação para um título já existente (após normalização). |
| `CONTENT_NOT_FOUND` | Domínio | Livro solicitado não existe no acervo. |
| `NO_BOOKS_FOR_FILTER` | Domínio | Nenhum livro corresponde ao critério informado em `FILTER`. |
| `EMPTY_LIBRARY` | Domínio | Acervo vazio ao executar `SHOW` (sem argumentos), `FILTER` ou ações dependentes no `MENU`. |
| `MISSING_REQUIRED_FIELD` | Domínio | Tentativa de concluir `ADD` ou salvar `EDIT` (com outros campos preenchidos) sem título. |
| `DELETED_NO_PARAM` | Aviso de fluxo | Edição deixou todos os seis campos vazios, removendo o registro automaticamente. |
| `ACTION_CANCELED` | Aviso de fluxo | Operação cancelada pelo usuário (`:cancel`, recusa de confirmação ou `Ctrl+C`). |
| `STORAGE_READ_FAIL` | Erro crítico | Falha ao ler/interpretar `books.json`, JSON corrompido ou estrutura fora do formato de array de objetos. |
| `STORAGE_WRITE_FAIL` | Erro crítico | Falha ao gravar dados no disco ou caminho inválido. |
| `STORAGE_PERMISSION_FAIL` | Erro crítico | Erro de permissão (`EACCES`, `EPERM`, `EROFS`) ao acessar o arquivo/diretório; orienta configurar `OPENLIB_DATA_DIR`. |

Erros críticos lançam `StorageError`, são exibidos explicitamente ao usuário e encerram a CLI com `exitCode = 1`.

## Persistência multiplataforma e escrita atômica

O módulo `src/services/storageServices.js` resolve o caminho de dados de forma independente do diretório de instalação (essencial para executáveis SEA e instalações globais):

1. Se `OPENLIB_DATA_DIR` estiver definida, usa `<OPENLIB_DATA_DIR>/books.json`.
2. Caso contrário, resolve o diretório de dados padrão do usuário:
   - **Windows**: `%LOCALAPPDATA%\openlib\books.json` (fallback: `<homedir>\AppData\Local\openlib\books.json`).
   - **macOS**: `$XDG_DATA_HOME/openlib/books.json` (se absoluto) ou `<homedir>/Library/Application Support/openlib/books.json`.
   - **Linux / outros POSIX**: `$XDG_DATA_HOME/openlib/books.json` (se absoluto) ou `<homedir>/.local/share/openlib/books.json`.

### Garantias de integridade
- **Inicialização automática**: quando `books.json` não existe (`ENOENT`), cria o diretório (permissão `0o700`) e inicializa o arquivo com `[]`.
- **Escrita atômica**: `saveBooks` escreve primeiro em um arquivo temporário único (`.books.json.<pid>.<uuid>.tmp` com `flag: 'wx'` e `mode: 0o600`) e substitui o destino via `fs.rename`. Em caso de locks transitórios no Windows (ex.: pastas sincronizadas pelo OneDrive com `EPERM`/`EBUSY`/`EACCES`), aplica fallback controlado com `fs.writeFile` e remove o temporário.
- **Validação de entrada e hidratação**: valida caminhos (rejeita vazios ou contendo `\0`), verifica se o JSON é um array de objetos simples e hidrata cada item em uma instância de `Book`.

## Empacotamento e distribuição (Node SEA)

Para distribuir o OPENLIB sem exigir Node.js instalado no computador do usuário, o projeto usa **Node.js Single Executable Applications (SEA)**:

- **Bundle único**: `scripts/build-sea.mjs` empacota `main.js` em CommonJS (`dist/openlib.cjs`) com `esbuild`.
- **Fonte ASCII embutida**: `src/cli/effects.js` importa `figlet/importable-fonts/Standard.js` diretamente, evitando leituras de arquivos `.flf` em disco que falhariam dentro de um binário SEA.
- **Detecção de entrada**: `main.js` verifica `process.getBuiltinModule?.('sea')?.isSea?.()` para executar `runCli()` automaticamente quando rodado como binário compilado, preservando a possibilidade de importar `runCli` em testes sem efeitos colaterais.
- **CI/CD**: `.github/workflows/release.yml` valida a suíte `npm test`, gera os binários para Windows (`x64`), Linux (`x64`) e macOS (`arm64`), executa smoke tests isolados com `OPENLIB_DATA_DIR` e publica os artefatos com `checksums.txt` (SHA-256).
