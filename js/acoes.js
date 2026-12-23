/** O que acontece quando alguém clica: chama a API, relê os dados e avisa o resultado. */
import { api } from "./api.js";
import { carregarDados, estado, postesLivres } from "./estado.js";
import { $, avisar, nomeStatus } from "./formato.js";
import { acoesDePostes } from "./postes.js";
import { desenharTelas } from "./telas.js";
import { acoesDeUsuarios } from "./usuarios.js";

/** antesDeDesenhar: ajuste opcional no estado, como selecionar o poste recém-criado. */
export async function alterar(pedido, mensagem, antesDeDesenhar) {
  await pedido;
  antesDeDesenhar?.();
  await carregarDados();
  desenharTelas();
  avisar(mensagem);
}

/** O seletor fica ao lado do botão clicado. */
const tecnicoEscolhido = (botao) => ({
  tecnicoId: Number(botao.closest(".actions").querySelector("select").value),
});

export const acoes = {
  ...acoesDeUsuarios(alterar),
  ...acoesDePostes(alterar),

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

  aprovar: (id, botao) =>
    alterar(api.executar(id, "aprovar", tecnicoEscolhido(botao)), "Chamado aprovado e atribuído ao técnico"),
  reatribuir: (id, botao) => alterar(api.executar(id, "reatribuir", tecnicoEscolhido(botao)), "Responsável atualizado"),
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
