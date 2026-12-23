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

async function chamar(metodo, rota, corpo) {
  const token = sessionStorage.getItem(CHAVE_TOKEN);
  let resposta;
  try {
    resposta = await fetch(`/api${rota}`, {
      method: metodo,
      headers: {
        ...(corpo && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: corpo && JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi("Sem conexão com a API. Confira se o Docker está rodando.", 0);
  }
  const dados = await resposta.json().catch(() => null);
  if (resposta.ok && dados) return dados;
  throw new ErroApi(mensagemDeErro(resposta.status, dados), resposta.status);
}

function mensagemDeErro(status, dados) {
  if (status === 429) return "Muitas tentativas. Aguarde um minuto.";
  if (status >= 500 || !dados?.message) return "A API não respondeu. Confira se o Docker está rodando.";
  return [dados.message].flat().join(". ");
}

export const api = {
  async entrar(email, senha) {
    const { token, usuario } = await chamar("POST", "/auth/login", { email, senha });
    sessionStorage.setItem(CHAVE_TOKEN, token);
    return usuario;
  },
  usuarioAtual: () => chamar("GET", "/auth/eu"),
  tecnicos: () => chamar("GET", "/tecnicos"),
  postes: () => chamar("GET", "/postes"),
  chamados: () => chamar("GET", "/chamados"),
  abrirChamado: (dados) => chamar("POST", "/chamados", dados),
  simularFalha: (posteId) => chamar("POST", `/postes/${posteId}/simular-falha`),
  /** acao: aprovar, reatribuir, rejeitar, cancelar, iniciar, pausar, retomar ou finalizar */
  executar: (chamadoId, acao, dados) => chamar("POST", `/chamados/${chamadoId}/${acao}`, dados),
};
