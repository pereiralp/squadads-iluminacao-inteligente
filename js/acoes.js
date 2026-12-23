/** O que acontece quando alguém clica: chama a API, relê os dados e avisa o resultado. */
import { api } from "./api.js";
import { carregarDados, estado, postesLivres } from "./estado.js";
import { $, avisar, nomeStatus } from "./formato.js";
import { desenharTelas } from "./telas.js";

async function alterar(pedido, mensagem) {
  await pedido;
  await carregarDados();
  desenharTelas();
  avisar(mensagem);
}

const tecnicoEscolhido = (id) => ({
  tecnicoId: Number(document.querySelector(`[data-tecnico-de="${id}"]`).value),
});

export const acoes = {
  simularFalha: (id) => alterar(api.simularFalha(id), "Falha detectada e chamado aberto automaticamente"),

  simularFalhaAleatoria() {
    const livres = postesLivres();
    if (!livres.length) return avisar("Todos os postes já têm chamado ativo");
    return acoes.simularFalha(livres[Math.floor(Math.random() * livres.length)].id);
  },

  abrirChamadoManual: () =>
    alterar(
      api.abrirChamado({
        posteId: Number($("manualPost").value),
        problema: "Manutenção preventiva solicitada",
        prioridade: "media",
      }),
      "Chamado manual criado e enviado para aprovação",
    ),

  aprovar: (id) => alterar(api.executar(id, "aprovar", tecnicoEscolhido(id)), "Chamado aprovado e atribuído ao técnico"),
  reatribuir: (id) => alterar(api.executar(id, "reatribuir", tecnicoEscolhido(id)), "Responsável atualizado"),
  rejeitar: (id) => alterar(api.executar(id, "rejeitar"), "Chamado rejeitado"),
  cancelar: (id) => alterar(api.executar(id, "cancelar"), "Chamado cancelado"),
  iniciar: (id) => alterar(api.executar(id, "iniciar"), "Atendimento iniciado"),
  pausar: (id) => alterar(api.executar(id, "pausar"), "Chamado marcado como pendente de peça"),
  retomar: (id) => alterar(api.executar(id, "retomar"), "Atendimento retomado"),
  finalizar: (id) =>
    alterar(
      api.executar(id, "finalizar", {
        diagnosticoRealizado: $("checkDiagnosis").checked,
        circuitoVerificado: $("checkCircuit").checked,
        observacao: $("techNote").value.trim(),
      }),
      "Chamado resolvido e poste normalizado",
    ),

  historico(posteId) {
    const linhas = estado.chamados
      .filter((chamado) => chamado.posteId === posteId)
      .map((chamado) => `Chamado #${chamado.id}: ${nomeStatus(chamado.status)}`);
    alert(`Histórico do poste ${posteId}\n${linhas.join("\n") || "Sem ocorrências"}`);
  },
};
