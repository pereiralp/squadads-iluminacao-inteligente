/** Relatório do período, exportações e parâmetros de demonstração. */
import { api } from "./api.js";
import { estado } from "./estado.js";
import { $, atualizar, esc, nomeStatus } from "./formato.js";

/* ---------- Período ---------- */

const dataLocal = (data) => new Date(data).toLocaleDateString("sv-SE"); // AAAA-MM-DD

function periodo() {
  const hoje = new Date();
  const mes = (deslocamento, dia) => dataLocal(new Date(hoje.getFullYear(), hoje.getMonth() + deslocamento, dia));
  const opcoes = {
    mes: [mes(0, 1), mes(1, 0)],
    anterior: [mes(-1, 1), mes(0, 0)],
    custom: [$("reportStart").value, $("reportEnd").value],
  };
  return opcoes[$("reportPeriod").value];
}

/** 0,4 → "24 min"; 30 → "30 h"; 72 → "3 dias" */
function duracao(horas) {
  if (horas === null) return "—";
  if (horas * 60 < 1) return "menos de 1 min";
  if (horas < 1) return `${Math.round(horas * 60)} min`;
  const numero = (valor) => valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return horas < 48 ? `${numero(horas)} h` : `${numero(horas / 24)} dias`;
}

const tabela = (titulos, linhas) =>
  linhas.length
    ? `<table><thead><tr>${titulos.map((t) => `<th>${t}</th>`).join("")}</tr></thead><tbody>${linhas.map((linha) => `<tr>${linha.map((valor) => `<td>${esc(valor)}</td>`).join("")}</tr>`).join("")}</tbody></table>`
    : '<p class="empty">Nada neste período</p>';

export async function carregarRelatorio() {
  const [inicio, fim] = periodo();
  if (!inicio || !fim) return;
  const dados = await api.relatorio(inicio, fim);
  if (String(periodo()) !== String([inicio, fim])) return; // o período mudou enquanto carregava

  const quadros = [
    ["Chamados abertos", dados.abertos, "No período"],
    ["Chamados resolvidos", dados.resolvidos, "Concluídos no período"],
    ["Tempo médio de reparo", duracao(dados.horasReparo), "Da abertura à conclusão"],
    ["Tempo médio de aprovação", duracao(dados.horasAprovacao), "Da abertura à aprovação"],
  ];
  atualizar(
    "reportOverview",
    quadros
      .map(([titulo, valor, nota]) => `<div class="insight-tile"><div class="label">${titulo}</div><strong>${valor}</strong><small>${nota}</small></div>`)
      .join(""),
  );
  atualizar("reportStatus", tabela(["Situação", "Chamados"], dados.porStatus.map((s) => [nomeStatus(s.status), s.total])));
  atualizar("reportPosts", tabela(["Poste", "Endereço", "Chamados"], dados.postes.map((p) => [p.id, p.endereco, p.chamados])));
  atualizar(
    "reportTechs",
    tabela(["Técnico", "Resolvidos", "Tempo médio de atendimento"], dados.porTecnico.map((t) => [t.nome, t.resolvidos, duracao(t.horasAtendimento)])),
  );
}

/* ---------- Exportações ---------- */

function chamadosDoPeriodo() {
  const [inicio, fim] = periodo();
  return estado.chamados.filter(({ criadoEm }) => dataLocal(criadoEm) >= inicio && dataLocal(criadoEm) <= fim);
}

function baixar(nome, conteudo, tipo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  Object.assign(document.createElement("a"), { href: url, download: nome }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportarJson() {
  const [inicio, fim] = periodo();
  const dados = { geradoEm: new Date().toISOString(), inicio, fim, postes: estado.postes, chamados: chamadosDoPeriodo() };
  baixar("firefly_relatorio.json", JSON.stringify(dados, null, 2), "application/json");
}

function exportarCsv() {
  const celula = (valor) => {
    const texto = String(valor ?? "");
    // Impede que o Excel execute como fórmula um texto digitado por alguém.
    return `"${(/^[=+\-@]/.test(texto) ? `'${texto}` : texto).replaceAll('"', '""')}"`;
  };
  const linhas = chamadosDoPeriodo().map((c) =>
    [c.id, c.posteId, c.problema, nomeStatus(c.status), c.tecnico?.nome, c.observacao].map(celula).join(";"),
  );
  const conteudo = ["id;poste;problema;status;tecnico;observacao", ...linhas].join("\n");
  baixar("chamados_firefly.csv", "\ufeff" + conteudo, "text/csv;charset=utf-8");
}

/* ---------- Parâmetros (ficam só neste navegador) ---------- */

const CHAVE_PARAMETROS = "firefly_parametros";
const PARAMETROS = { settingTariff: 0.92, settingEmission: 0.084, settingOffline: 10, settingApproval: 4 };

function lerParametros() {
  try {
    return { ...PARAMETROS, ...JSON.parse(localStorage.getItem(CHAVE_PARAMETROS)) };
  } catch {
    return PARAMETROS;
  }
}

function iniciarParametros() {
  for (const [id, valor] of Object.entries(lerParametros())) if ($(id)) $(id).value = valor;
  $("saveSettings").addEventListener("click", () => {
    const valores = Object.entries(PARAMETROS).map(([id, padrao]) => [id, Number($(id).value) || padrao]);
    localStorage.setItem(CHAVE_PARAMETROS, JSON.stringify(Object.fromEntries(valores)));
    $("settingsFeedback").textContent = "Parâmetros salvos neste navegador.";
    setTimeout(() => ($("settingsFeedback").textContent = ""), 2600);
  });
}

export function iniciarRelatorios({ aoFalhar }) {
  const recarregar = () => carregarRelatorio().catch(aoFalhar);
  $("reportPeriod").addEventListener("change", (evento) => {
    if (evento.target.value === "custom" && !$("reportStart").value) {
      $("reportStart").value = $("reportEnd").value = dataLocal(new Date());
    }
    $("reportRange").classList.toggle("hidden", evento.target.value !== "custom");
    recarregar();
  });
  $("reportStart").addEventListener("change", recarregar);
  $("reportEnd").addEventListener("change", recarregar);
  $("exportJson").addEventListener("click", exportarJson);
  $("exportCsv").addEventListener("click", exportarCsv);
  iniciarParametros();
}
