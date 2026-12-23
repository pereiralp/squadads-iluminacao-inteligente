/** Utilitários de tela: busca de elementos, textos seguros e avisos. */
export const $ = (id) => document.getElementById(id);

const ENTIDADES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (valor) => String(valor ?? "").replace(/[&<>"']/g, (c) => ENTIDADES[c]);

const STATUS = {
  aguardando: "Aguardando aprovação",
  aprovado: "Aprovado",
  em_atendimento: "Em andamento",
  pendente_peca: "Pendente de peça",
  resolvido: "Resolvido",
  rejeitado: "Rejeitado",
  cancelado: "Cancelado",
  manutencao: "Em manutenção",
  offline: "Offline",
  normal: "Normal",
  atencao: "Atenção",
  falha: "Falha",
};
const PRIORIDADES = { critica: "Crítica", alta: "Alta", media: "Média", baixa: "Baixa" };

export const nomeStatus = (status) => STATUS[status] ?? status;
export const nomePrioridade = (prioridade) => PRIORIDADES[prioridade] ?? prioridade;
export const selo = (status) =>
  `<span class="status ${esc(status.replaceAll("_", "-"))}">${esc(nomeStatus(status))}</span>`;

export const dataHora = (data) =>
  new Date(data).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

const ultimoHtml = new WeakMap();
/** Só mexe na tela se o conteúdo mudou, para não apagar o que a pessoa está preenchendo. */
export function atualizar(id, html) {
  const elemento = $(id);
  if (ultimoHtml.get(elemento) === html) return;
  ultimoHtml.set(elemento, html);
  elemento.innerHTML = html;
}

let temporizador;
/** fixo: continua na tela até o próximo aviso. */
export function avisar(texto, { fixo = false } = {}) {
  const aviso = $("toast");
  aviso.textContent = texto;
  aviso.classList.remove("hidden");
  clearTimeout(temporizador);
  if (!fixo) temporizador = setTimeout(() => aviso.classList.add("hidden"), 3200);
}
