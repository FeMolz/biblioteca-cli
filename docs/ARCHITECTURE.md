# Arquitetura OPENLIB — V1

## Escopo

OPENLIB é uma CLI interativa para manter uma biblioteca pessoal em um arquivo JSON local. A V1 usa JavaScript com ES Modules e APIs nativas do Node.js, sem dependências externas. A arquitetura é em camadas, inspirada em MVC, com fluxo de dados unidirecional.

## Estrutura de pastas

```text
.
|-- data/
|   `-- books.json
|-- src/
|   |-- cli/
|   |   `-- parser.js
|   |-- constants/
|   |   `-- errors.js
|   |-- controllers/
|   |   `-- bookController.js
|   |-- models/
|   |   `-- Book.js
|   `-- services/
|       `-- storageServices.js
`-- main.js
```

| Componente | Responsabilidade |
| --- | --- |
| `main.js` | Entry point executável com shebang `#!/usr/bin/env node`; inicializa `node:readline/promises`, mantém o REPL `openlib> ` e coordena a entrada e saída do terminal. |
| `src/cli/parser.js` | Separa o comando dos argumentos, normaliza o comando para comparação case-insensitive e roteia a solicitação ao controller. Trata a sintaxe das listas delimitadas por vírgula. |
| `src/controllers/bookController.js` | Valida tipos e argumentos, aplica regras de negócio, coordena operações com modelos e armazenamento e retorna resultados ou erros adequados à CLI. |
| `src/models/Book.js` | Representa um livro e seu comportamento de domínio por meio de `isEmpty()` e `getNormalized()`. |
| `src/services/storageServices.js` | Lê e grava `data/books.json` de forma assíncrona usando `node:fs/promises`; resolve o caminho absoluto a partir de `import.meta.url`, cria o arquivo quando recebe `ENOENT` e hidrata registros em instâncias de `Book`. |
| `src/constants/errors.js` | Expõe o catálogo centralizado e imutável de mensagens de erro e avisos com `Object.freeze`. |
| `data/books.json` | Persistência local do acervo. O arquivo é inicializado automaticamente quando ainda não existe. |

## Fluxo de dados

```text
+---------------------+
| Terminal (Input)    |
+----------+----------+
           | linha de comando / respostas interativas
           v
+---------------------+
| Parser              | tokeniza, normaliza comando e roteia
+----------+----------+
           |
           v
+---------------------+
| Controller          | valida entradas e aplica regras de negócio
+----------+----------+
           |
           v
+---------------------+
| Model: Book         | representa e normaliza dados de domínio
+----------+----------+
           |
           v
+---------------------+
| StorageService      | leitura/escrita assíncrona
+----------+----------+
           |
           v
+---------------------+
| data/books.json     | persistência local
+---------------------+
```

O fluxo de aplicação é `Terminal (Input) -> Parser -> Controller -> Model -> StorageService (JSON)`. A saída percorre o caminho de retorno até o terminal. O parser não aplica regras de persistência, e o serviço de armazenamento não decide regras de negócio.

## Modelo de dados e identidade

Cada registro persistido contém somente os seguintes campos:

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

- `id` é gerado com `randomUUID` de `node:crypto` e funciona como chave primária interna. A edição localiza o registro por esse identificador, evitando depender do título mutável.
- `titulo` é obrigatório para cadastro; `autor`, `editora`, `paginas`, `anoLeitura` e `dataLancamento` são opcionais e salvos como `""` quando pulados com Enter.
- Não existem campos de status ou categoria na V1.
- A normalização usada em comparações e buscas de título é `trim().toLowerCase()`. Ela ignora caixa e espaços nas extremidades, sem alterar a grafia preservada no JSON.
- `Book.getNormalized()` fornece a representação normalizada necessária às comparações; a apresentação e a persistência mantêm os valores originais digitados.
- `Book.isEmpty()` permite identificar a condição de remoção automática no fluxo de edição: todos os seis campos de conteúdo vazios.

## Inicialização, REPL e cancelamento

O entry point inicia a interface de linha de comando com `node:readline/promises` e exibe `openlib> ` até receber `QUIT` ou o encerramento da entrada. O parser aceita nomes de comandos em qualquer combinação de maiúsculas e minúsculas.

Comandos que precisam de dados podem solicitar valores em prompts sequenciais. Em qualquer prompt, a entrada `:cancel` interrompe a operação em andamento, não persiste alterações daquela operação e retorna ao prompt principal. `QUIT` fecha a interface readline e encerra o programa.

## Especificação dos comandos

| Comando | Parâmetros | Comportamento |
| --- | --- | --- |
| `ADD` | Opcional: `<título>` | Sem parâmetro, solicita título, autor, editora, número de páginas, ano de leitura e data de lançamento. Com título, valida a duplicidade antes dos prompts opcionais. Pressionar Enter nos campos opcionais salva como `""`. |
| `EDIT` | Obrigatório: `<título>` | Localiza o livro e solicita título e campos opcionais em sequência, exibindo o valor atual. Enter mantém o valor atual e `-` substitui o valor por `""`. Rejeita título duplicado. Se todos os campos ficarem vazios ao salvar, remove o registro e emite `DELETED_NO_PARAM`. |
| `SHOW` | Opcional: `<título1>, <título2>, ...` | Sem parâmetros, lista todos os registros em tabela; se o acervo estiver vazio, emite `EMPTY_LIBRARY`. Com parâmetros, exibe os livros encontrados. |
| `FILTER` | Obrigatório: `<ano/data\|autor>` | Lista todos os títulos cadastrados que correspondem ao ano/data de leitura ou ao nome do autor informado. |
| `DEL` | Um ou mais títulos separados por vírgula | Exige ao menos um título e remove os registros correspondentes. |
| `INFO` | Obrigatório: `<título>` | Exibe todos os campos do livro localizado. |
| `HELP` | Nenhum | Mostra comandos e exemplos de sintaxe. |
| `CLEAR` | Nenhum | Limpa a tela do terminal. |
| `QUIT` | Nenhum | Encerra o REPL e fecha readline. |

Os comandos `ADD`, `EDIT` e `INFO` aceitam no máximo um título como argumento de linha. `SHOW` e `DEL` usam listas de títulos separadas por vírgula. Um argumento vazio entre vírgulas, como em `DEL Livro A, , Livro B`, produz `EMPTY_ARG_IN_LIST`.

### Política de lotes

`SHOW` e `DEL` usam política *best-effort*: cada título válido encontrado é processado e confirmado independentemente dos demais. Títulos inexistentes geram `CONTENT_NOT_FOUND`, sem cancelar o lote. Erros de sintaxe da lista, como argumento vazio entre vírgulas, são reportados como `EMPTY_ARG_IN_LIST`.

## Catálogo de erros e avisos

O catálogo em `src/constants/errors.js` é congelado com `Object.freeze`. Erros representam entrada inválida, violação de domínio ou falha sistêmica; avisos informam cancelamentos ou remoções que não são falhas.

| Código | Categoria | Condição |
| --- | --- | --- |
| `UNKNOWN_COMMAND` | Sintaxe | Comando não reconhecido. |
| `NO_PARAM` | Sintaxe | `EDIT`, `DEL` ou `INFO` foi enviado sem os parâmetros obrigatórios. |
| `TOO_MANY_PARAMS` | Sintaxe | Mais de um parâmetro foi enviado para `ADD`, `EDIT` ou `INFO`. |
| `EMPTY_ARG_IN_LIST` | Sintaxe | Existe um argumento vazio em uma lista separada por vírgulas. |
| `IN_STORAGE` | Domínio | Cadastro ou renomeação para um título já existente, após normalização. |
| `CONTENT_NOT_FOUND` | Domínio | Livro solicitado não existe no armazenamento. Em lotes, aplica-se apenas aos itens ausentes. |
| `EMPTY_LIBRARY` | Domínio | `SHOW` sem argumentos foi executado sem livros cadastrados. |
| `MISSING_REQUIRED_FIELD` | Domínio | Tentativa de concluir `ADD` sem título. |
| `DELETED_NO_PARAM` | Aviso de fluxo | A edição deixou título, autor e editora vazios, causando a remoção automática. |
| `ACTION_CANCELED` | Aviso de fluxo | O usuário digitou `:cancel` durante um prompt interativo. |
| `STORAGE_READ_FAIL` | Erro crítico de sistema | Falha ao ler ou interpretar o JSON, incluindo conteúdo corrompido. |
| `STORAGE_WRITE_FAIL` | Erro crítico de sistema | Falha ao persistir alterações no disco. |

Erros críticos de armazenamento devem ser comunicados explicitamente: não devem ser convertidos em sucesso nem ocultados por valores padrão silenciosos.

## Persistência e tratamento de falhas

O serviço resolve o caminho do arquivo com base na URL do módulo (`import.meta.url`), em vez de depender do diretório de trabalho atual. Operações de arquivo são assíncronas. Se o arquivo não existir (`ENOENT`), cria o armazenamento inicial vazio; outros erros de leitura e falhas de escrita são reportados como `STORAGE_READ_FAIL` e `STORAGE_WRITE_FAIL`, respectivamente.

Ao carregar os registros, o serviço transforma cada objeto JSON em uma instância de `Book`, mantendo o comportamento de domínio disponível após a leitura. A escrita serializa os livros para o formato JSON definido nesta especificação.