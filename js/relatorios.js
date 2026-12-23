/** Exportações e parâmetros de demonstração (estes ficam só neste navegador). */
import { estado } from "./estado.js";
import { $ } from "./formato.js";

const CHAVE_PARAMETROS = "firefly_parametros";
const PARAMETROS = {
  settingTariff: 0.92,
  settingEmission: 0.084,
  settingOffline: 10,
  settingApproval: 4,
};

function baixar(nome, conteudo, tipo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const link = Object.assign(document.createElement("a"), { href: url, download: nome });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportarJson() {
  const { postes, chamados } = estado;
  const conteudo = JSON.stringify({ geradoEm: new Date().toISOString(), postes, chamados }, null, 2);
  baixar("firefly_relatorio.json", conteudo, "application/json");
}

function exportarCsv() {
  const celula = (valor) => {
    const texto = String(valor ?? "");
    // Impede que o Excel execute como fórmula um texto digitado por alguém.
    return `"${(/^[=+\-@]/.test(texto) ? `'${texto}` : texto).replaceAll('"', '""')}"`;
  };
  const linhas = estado.chamados.map((c) =>
    [c.id, c.posteId, c.problema, c.status, c.tecnico?.nome, c.observacao].map(celula).join(";"),
  );
  const conteudo = ["id;poste;problema;status;tecnico;observacao", ...linhas].join("\n");
  baixar("chamados_firefly.csv", "\ufeff" + conteudo, "text/csv;charset=utf-8");
}

function lerParametros() {
  try {
    return { ...PARAMETROS, ...JSON.parse(localStorage.getItem(CHAVE_PARAMETROS)) };
  } catch {
    return PARAMETROS;
  }
}

export function iniciarRelatorios() {
  $("exportJson").addEventListener("click", exportarJson);
  $("exportCsv").addEventListener("click", exportarCsv);

  for (const [id, valor] of Object.entries(lerParametros())) if ($(id)) $(id).value = valor;
  $("saveSettings").addEventListener("click", () => {
    const valores = Object.entries(PARAMETROS).map(([id, padrao]) => [id, Number($(id).value) || padrao]);
    localStorage.setItem(CHAVE_PARAMETROS, JSON.stringify(Object.fromEntries(valores)));
    $("settingsFeedback").textContent = "Parâmetros salvos neste navegador.";
    setTimeout(() => ($("settingsFeedback").textContent = ""), 2600);
  });
}
