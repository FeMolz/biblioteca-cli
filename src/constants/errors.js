export const ERROR_MSG = Object.freeze({
    UNKNOWN_COMMAND: (cmd) =>
        `Comando "${cmd}" não reconhecido. Digite HELP para ver as opções.`,
    NO_PARAM: (cmd) =>
        `Comando "${cmd}" exige parâmetros. Exemplo: ${cmd} <nome_do_livro>`,
    TOO_MANY_PARAMS: (cmd) =>
        `Comando "${cmd}" aceita apenas um livro por vez.`,
    EMPTY_ARG_IN_LIST: 'Argumento vazio detectado na lista. Verifique as vírgulas.',

    IN_STORAGE: (titulo) =>
        `O livro "${titulo}" já está cadastrado na biblioteca.`,
    CONTENT_NOT_FOUND: (titulo) => `Livro "${titulo}" não encontrado.`,
    EMPTY_LIBRARY: 'A biblioteca está vazia. Use ADD para cadastrar o primeiro livro.',
    MISSING_REQUIRED_FIELD: 'O título é obrigatório para cadastrar um livro.',

    DELETED_NO_PARAM: (titulo) =>
        `Livro "${titulo}" removido por ficar sem informações.`,
    ACTION_CANCELED: 'Operação cancelada pelo usuário.',

    STORAGE_READ_FAIL: 'Erro crítico: O arquivo de dados está corrompido.',
    STORAGE_WRITE_FAIL: 'Erro crítico: Não foi possível salvar os dados no disco.',
});

