/** Único arquivo que conversa com o servidor. */
const CHAVE_TOKEN = "firefly_token";

export class ErroApi extends Error {
  constructor(mensagem, status) {
    super(mensagem);
    this.status = status;
  }
}

export const sessao = {
  existe: () => Boolean(sessionStorage.getItem(CHAVE_TOKEN)),
  encerrar: () => sessionStorage.removeItem(CHAVE_TOKEN),
};

async function chamar(metodo, rota, corpo, ler = "json") {
  const arquivo = corpo instanceof FormData; // o navegador define o tipo do envio
  const token = sessionStorage.getItem(CHAVE_TOKEN);
  let resposta;
  try {
    resposta = await fetch(`/api${rota}`, {
      method: metodo,
      headers: {
        ...(corpo && !arquivo && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: arquivo ? corpo : corpo && JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi("Sem conexão com a API. Confira se o Docker está rodando.", 0);
  }
  const dados = await resposta[resposta.ok ? ler : "json"]().catch(() => null);
  if (resposta.ok && dados) return dados;
  throw new ErroApi(mensagemDeErro(resposta.status, dados), resposta.status);
}

function mensagemDeErro(status, dados) {
  if (status === 429) return "Muitas tentativas. Aguarde um minuto.";
  if (status === 413) return "A foto passa de 5 MB";
  if (status >= 500 || !dados?.message) return "A API não respondeu. Confira se o Docker está rodando.";
  return [dados.message].flat().join(". ");
}

function guardarSessao({ token, usuario }) {
  sessionStorage.setItem(CHAVE_TOKEN, token);
  return usuario;
}

export const api = {
  entrar: async (email, senha) => guardarSessao(await chamar("POST", "/auth/login", { email, senha })),
  trocarSenha: async (senhaAtual, novaSenha) =>
    guardarSessao(await chamar("POST", "/auth/senha", { senhaAtual, novaSenha })),
  usuarioAtual: () => chamar("GET", "/auth/eu"),

  usuarios: () => chamar("GET", "/usuarios"),
  criarUsuario: (dados) => chamar("POST", "/usuarios", dados),
  editarUsuario: (id, dados) => chamar("PATCH", `/usuarios/${id}`, dados),
  definirSenha: (id, senha) => chamar("POST", `/usuarios/${id}/senha`, { senha }),

  postes: () => chamar("GET", "/postes"),
  criarPoste: (dados) => chamar("POST", "/postes", dados),
  editarPoste: (id, dados) => chamar("PATCH", `/postes/${id}`, dados),
  excluirPoste: (id) => chamar("DELETE", `/postes/${id}`),

  chamados: () => chamar("GET", "/chamados"),
  chamado: (id) => chamar("GET", `/chamados/${id}`),
  comentar: (id, texto) => chamar("POST", `/chamados/${id}/comentarios`, { texto }),
  anexarFoto(id, momento, foto) {
    const corpo = new FormData();
    corpo.set("momento", momento);
    corpo.set("arquivo", foto, "foto.jpg");
    return chamar("POST", `/chamados/${id}/fotos`, corpo);
  },
  foto: (id) => chamar("GET", `/fotos/${id}`, undefined, "blob"),
  relatorio: (inicio, fim) => chamar("GET", `/relatorios?${new URLSearchParams({ inicio, fim })}`),
  abrirChamado: (dados) => chamar("POST", "/chamados", dados),
  simularFalha: (posteId) => chamar("POST", `/postes/${posteId}/simular-falha`),
  /** acao: aprovar, reatribuir, rejeitar, cancelar, iniciar, pausar, retomar ou finalizar */
  executar: (chamadoId, acao, dados) => chamar("POST", `/chamados/${chamadoId}/${acao}`, dados),
};
