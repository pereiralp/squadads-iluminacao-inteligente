/** Desenha cada tela a partir do estado. Não chama a API nem altera dados. */
import { desenharChamado } from "./chamado.js";
import { buscarPoste, ehGestor, estado, estaAtivo, postesLivres, tecnicosAtivos } from "./estado.js";
import { $, atualizar, esc, nomePrioridade, selo } from "./formato.js";
import { desenharMapas } from "./mapa.js";
import { desenharUsuarios } from "./usuarios.js";

const contarPostes = (status) => estado.postes.filter((poste) => poste.status === status).length;
const contarChamados = (condicao) => estado.chamados.filter(condicao).length;

export function desenharTelas() {
  painelGeral();
  desenharMapas();
  detalhePoste();
  tabelaPostes();
  tabelaIluminacao();
  opcoesChamadoManual();
  tabelaChamados();
  appTecnico();
  alertas();
  resumos();
  desenharUsuarios();
  desenharChamado();
}

function painelGeral() {
  const ativos = contarChamados(estaAtivo);
  const cartoes = [
    ["Luminárias ativas", `${contarPostes("normal")} / ${estado.postes.length}`, "Postes da demonstração"],
    ["Consumo mensal", "1.250 kWh", "Valor simulado"],
    ["Chamados ativos", ativos, "Aguardando ou em atendimento"],
    ["Energia gerada", "2.000 kWh", "Solar / mês (simulado)"],
  ];
  atualizar(
    "metrics",
    cartoes
      .map(
        ([titulo, valor, nota]) =>
          `<div class="card"><div class="label">${titulo}</div><div class="number">${valor}</div><small>${nota}</small></div>`,
      )
      .join(""),
  );
  atualizar(
    "summary",
    `<div class="detail"><div>🟢 Normal<strong>${contarPostes("normal")}</strong></div><div>🔴 Falha<strong>${contarPostes("falha")}</strong></div><div>🟡 Atenção<strong>${contarPostes("atencao")}</strong></div><div>🛠 Em manutenção<strong>${contarPostes("manutencao")}</strong></div></div>`,
  );
  atualizar(
    "recentTickets",
    estado.chamados
      .slice(0, 3)
      .map(
        (chamado) =>
          `<div class="activity-row"><span class="activity-icon">⚡</span><span><b>Poste #${chamado.posteId}</b><small>${esc(chamado.problema)}</small></span>${selo(chamado.status)}</div>`,
      )
      .join("") || '<div class="empty">Nenhuma ocorrência</div>',
  );
  $("alertDot").style.display = contarChamados((c) => c.status === "aguardando") ? "block" : "none";
}

export function detalhePoste() {
  const poste = buscarPoste(estado.posteSelecionado);
  if (!poste) return atualizar("postDetail", "Selecione um poste no mapa.");
  const botao = (acao, texto, classe = "btn alt small") =>
    `<button class="${classe}" data-action="${acao}" data-id="${poste.id}">${texto}</button>`;
  const doGestor = ehGestor()
    ? botao("simularFalha", "Simular falha", "btn small") +
      botao("editarPoste", "Editar") +
      botao("moverPoste", "Mover no mapa") +
      botao("excluirPoste", "Excluir")
    : "";
  atualizar(
    "postDetail",
    `<h2>Poste ${poste.id} — ${esc(poste.endereco)}</h2><div class="detail"><div>Status<strong>${selo(poste.status)}</strong></div><div>Ocorrência<strong>${esc(poste.problema || "Nenhuma")}</strong></div><div>Luminosidade<strong>${poste.luminosidade}%</strong></div><div>Comunicação<strong>OK (simulada)</strong></div></div><div class="actions">${botao("historico", "Ver histórico")}${doGestor}${botao("localizarPoste", "📍 Localizar no mapa")}</div>`,
  );
}

export function tabelaPostes() {
  const busca = $("searchPost").value.trim().toLowerCase();
  const status = $("filterPost").value;
  const linhas = estado.postes
    .filter(
      (poste) =>
        (status === "todos" || poste.status === status) &&
        `${poste.id} ${poste.endereco}`.toLowerCase().includes(busca),
    )
    .map(
      (poste) =>
        `<tr class="row-focus" tabindex="0" data-focus-post="${poste.id}" title="Localizar poste #${poste.id}"><td>#${poste.id}</td><td>${esc(poste.endereco)}</td><td>${selo(poste.status)}</td><td>${poste.luminosidade}%</td><td><button class="btn alt small" data-action="localizarPoste" data-id="${poste.id}" aria-label="Localizar poste ${poste.id} no mapa">Localizar ↗</button></td></tr>`,
    );
  atualizar(
    "postsTable",
    `<table><thead><tr><th>Poste</th><th>Endereço</th><th>Status</th><th>Luminosidade</th><th></th></tr></thead><tbody>${linhas.join("")}</tbody></table>`,
  );
}

function tabelaIluminacao() {
  const linhas = estado.postes.map(
    (poste) =>
      `<tr><td>${poste.id} — ${esc(poste.endereco)}</td><td>${selo(poste.status)}</td><td>${poste.luminosidade}%</td><td>Online (simulado)</td></tr>`,
  );
  atualizar(
    "lightsTable",
    `<div class="tablewrap"><table><tr><th>Poste</th><th>Estado</th><th>Intensidade</th><th>Sensor</th></tr>${linhas.join("")}</table></div>`,
  );
}

function opcoesChamadoManual() {
  const livres = postesLivres();
  atualizar(
    "manualPost",
    livres.map((poste) => `<option value="${poste.id}">Poste ${poste.id} — ${esc(poste.endereco)}</option>`).join("") ||
      '<option value="">Todos os postes já têm chamado</option>',
  );
  $("createManualTicket").disabled = !livres.length;
}

function escolhaTecnico(chamado) {
  const opcoes = tecnicosAtivos().map(
    (tecnico) =>
      `<option value="${tecnico.id}"${tecnico.id === chamado.tecnicoId ? " selected" : ""}>${esc(tecnico.nome)}</option>`,
  );
  return `<select aria-label="Técnico do chamado ${chamado.id}">${opcoes.join("") || '<option value="">Nenhum técnico ativo</option>'}</select>`;
}

export function botoesGestor(chamado) {
  const botao = (acao, texto, classe = "btn alt small") =>
    `<button class="${classe}" data-action="${acao}" data-id="${chamado.id}">${texto}</button>`;
  if (!ehGestor()) return "";
  if (chamado.status === "aguardando") {
    return escolhaTecnico(chamado) + botao("aprovar", "Aprovar e atribuir", "btn small") + botao("rejeitar", "Rejeitar") + botao("cancelar", "Cancelar");
  }
  if (chamado.status === "aprovado") {
    return escolhaTecnico(chamado) + botao("reatribuir", "Reatribuir") + botao("cancelar", "Cancelar");
  }
  if (estaAtivo(chamado)) return escolhaTecnico(chamado) + botao("reatribuir", "Reatribuir");
  return "";
}

export function tabelaChamados() {
  const status = $("filterTicket").value;
  const prioridade = $("filterPriority").value;
  const linhas = estado.chamados
    .filter(
      (chamado) =>
        (status === "todos" || chamado.status === status) &&
        (prioridade === "todos" || chamado.prioridade === prioridade),
    )
    .map(
      (chamado) =>
        `<tr><td><button class="link-chamado" data-action="abrirChamado" data-id="${chamado.id}">#${chamado.id}</button></td><td>${chamado.posteId} — ${esc(chamado.poste.endereco)}</td><td>${esc(chamado.problema)}</td><td>${nomePrioridade(chamado.prioridade)}</td><td>${selo(chamado.status)}</td><td>${esc(chamado.tecnico?.nome ?? "A definir")}</td><td><div class="actions">${botoesGestor(chamado)}</div></td></tr>`,
    );
  atualizar(
    "ticketsTable",
    `<table><tr><th>Chamado</th><th>Poste</th><th>Problema</th><th>Prioridade</th><th>Status</th><th>Responsável</th><th>Ação</th></tr>${linhas.join("")}</table>`,
  );
}

export function appTecnico() {
  $("mobileTitle").textContent = ehGestor()
    ? "Ordens de todos os técnicos"
    : `Ordens do dia — ${estado.usuario?.nome ?? ""}`;
  const filtro = $("filterMobile").value;
  const ordens = estado.chamados.filter(
    (chamado) => chamado.tecnicoId && !["rejeitado", "cancelado"].includes(chamado.status),
  );
  atualizar(
    "mobileOrders",
    ordens
      .filter((chamado) => filtro === "todos" || chamado.status === filtro)
      .map(
        (chamado) =>
          `<div class="order" data-action="abrirOrdem" data-id="${chamado.id}"><b>Poste ${chamado.posteId} — ${esc(chamado.poste.endereco)}</b><small>${esc(chamado.problema)} · ${selo(chamado.status)} · ${nomePrioridade(chamado.prioridade)}</small></div>`,
      )
      .join("") || '<div class="empty">Nenhuma ordem disponível. O gestor precisa aprovar os chamados.</div>',
  );
  const aberta = ordens.find((chamado) => chamado.id === estado.chamadoSelecionado);
  atualizar("mobileDetail", aberta ? detalheOrdem(aberta) : "");
}

function detalheOrdem(chamado) {
  const botao = (acao, texto, classe = "btn") =>
    `<button class="${classe}" data-action="${acao}" data-id="${chamado.id}">${texto}</button>`;
  const etapas = {
    aprovado: () => botao("iniciar", "Iniciar atendimento"),
    em_atendimento: () =>
      `<label class="field"><input type="checkbox" id="checkDiagnosis"> Diagnóstico realizado</label><label class="field"><input type="checkbox" id="checkCircuit"> Circuito verificado</label><label class="field">Observações<input id="techNote" maxlength="2000" placeholder="Descreva o serviço"></label><div class="actions">${botao("finalizar", "Finalizar atendimento")}${botao("pausar", "Pendente de peça", "btn alt")}</div>`,
    pendente_peca: () => botao("retomar", "Retomar atendimento"),
  };
  const situacao = {
    pendente_peca: "Aguardando peça ou insumo para continuar.",
    resolvido: `Atendimento concluído. ${chamado.observacao}`,
  }[chamado.status];
  return `<div class="panel" style="margin:12px"><h2>Atendimento #${chamado.id}</h2><p>Poste ${chamado.posteId} — ${esc(chamado.problema)}</p><p>${selo(chamado.status)} · ${nomePrioridade(chamado.prioridade)}</p>${situacao ? `<p class="notice">${esc(situacao)}</p>` : ""}${ehGestor() ? "" : (etapas[chamado.status]?.() ?? "")}<p>${botao("abrirChamado", "Fotos e comentários", "btn alt")}</p></div>`;
}

function alertas() {
  atualizar(
    "alertsList",
    estado.postes
      .filter((poste) => poste.status !== "normal")
      .map(
        (poste) =>
          `<div class="order"><b>Poste ${poste.id} — ${esc(poste.endereco)}</b><small>${selo(poste.status)} ${esc(poste.problema)}</small></div>`,
      )
      .join("") || '<div class="empty">Sem alertas ativos</div>',
  );
}

function resumos() {
  const quadros = (id, itens) =>
    atualizar(
      id,
      itens
        .map(
          ([titulo, valor, nota]) =>
            `<div class="insight-tile"><div class="label">${titulo}</div><strong>${valor}</strong><small>${nota}</small></div>`,
        )
        .join(""),
    );
  const total = estado.postes.length;
  const media = total ? Math.round(estado.postes.reduce((soma, p) => soma + p.luminosidade, 0) / total) : 0;

  quadros("lightingOverview", [
    ["Luminárias normais", contarPostes("normal"), "Monitoramento demonstrativo"],
    ["Necessitam atenção", total - contarPostes("normal"), "Alertas, falhas e manutenções"],
    ["Luminosidade média", `${media}%`, "Indicador estimado"],
  ]);
  quadros("alertOverview", [
    ["Falhas críticas", contarPostes("falha"), "Sinalização vermelha"],
    ["Em atenção", contarPostes("atencao"), "Avaliação preventiva"],
    ["Aguardando aprovação", contarChamados((c) => c.status === "aguardando"), "Dependem do gestor"],
  ]);
}
