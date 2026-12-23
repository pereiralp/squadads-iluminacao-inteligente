/** Dados em memória. A fonte da verdade é o banco: aqui fica só a última leitura. */
import { api } from "./api.js";

const vazio = () => ({
  usuario: null,
  postes: [],
  chamados: [],
  usuarios: [],
  posteSelecionado: null,
  /** Ordem aberta no app do técnico. */
  chamadoSelecionado: null,
  /** Página do chamado: qual abrir e os detalhes já carregados. */
  chamadoAbertoId: null,
  chamadoAberto: null,
});

export const estado = vazio();

const ENCERRADOS = ["resolvido", "rejeitado", "cancelado"];
export const estaAtivo = (chamado) => !ENCERRADOS.includes(chamado.status);
export const ehGestor = () => estado.usuario?.perfil === "gestor";
export const buscarPoste = (id) => estado.postes.find((poste) => poste.id === id);
export const tecnicosAtivos = () =>
  estado.usuarios.filter((usuario) => usuario.perfil === "tecnico" && usuario.ativo);
export const postesLivres = () => {
  const ocupados = new Set(estado.chamados.filter(estaAtivo).map((chamado) => chamado.posteId));
  return estado.postes.filter((poste) => !ocupados.has(poste.id));
};

let ultimaLeitura = 0;

export function limparEstado() {
  ultimaLeitura++;
  Object.assign(estado, vazio());
}

/** O chamado pode ter sido passado a outro técnico enquanto a página estava aberta. */
function nuloSeNaoEncontrado(erro) {
  if (erro.status === 404) return null;
  throw erro;
}

/** Lê tudo de novo. Uma resposta atrasada nunca substitui outra mais recente. */
export async function carregarDados() {
  const leitura = ++ultimaLeitura;
  const { chamadoAbertoId } = estado;
  const [postes, chamados, usuarios, chamadoAberto] = await Promise.all([
    api.postes(),
    api.chamados(),
    ehGestor() ? api.usuarios() : [],
    chamadoAbertoId ? api.chamado(chamadoAbertoId).catch(nuloSeNaoEncontrado) : null,
  ]);
  if (leitura !== ultimaLeitura) return;
  Object.assign(estado, { postes, chamados, usuarios, chamadoAberto });
  estado.posteSelecionado ??= postes[0]?.id ?? null;
}
