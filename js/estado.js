/** Dados em memória. A fonte da verdade é o banco: aqui fica só a última leitura. */
import { api } from "./api.js";

const vazio = () => ({
  usuario: null,
  postes: [],
  chamados: [],
  tecnicos: [],
  posteSelecionado: null,
  chamadoSelecionado: null,
});

export const estado = vazio();

const ENCERRADOS = ["resolvido", "rejeitado", "cancelado"];
export const estaAtivo = (chamado) => !ENCERRADOS.includes(chamado.status);
export const ehGestor = () => estado.usuario?.perfil === "gestor";
export const buscarPoste = (id) => estado.postes.find((poste) => poste.id === id);
export const postesLivres = () => {
  const ocupados = new Set(estado.chamados.filter(estaAtivo).map((chamado) => chamado.posteId));
  return estado.postes.filter((poste) => !ocupados.has(poste.id));
};

let ultimaLeitura = 0;

export function limparEstado() {
  ultimaLeitura++;
  Object.assign(estado, vazio());
}

/** Lê tudo de novo. Uma resposta atrasada nunca substitui outra mais recente. */
export async function carregarDados() {
  const leitura = ++ultimaLeitura;
  const [postes, chamados, tecnicos] = await Promise.all([
    api.postes(),
    api.chamados(),
    ehGestor() ? api.tecnicos() : [],
  ]);
  if (leitura !== ultimaLeitura) return;
  Object.assign(estado, { postes, chamados, tecnicos });
  estado.posteSelecionado ??= postes[0]?.id ?? null;
}
