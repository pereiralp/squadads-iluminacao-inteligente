/** Cadastro de postes, com a posição escolhida no mapa. */
import { api } from "./api.js";
import { abrirFormulario, campo } from "./dialogo.js";
import { buscarPoste, estado } from "./estado.js";
import { avisar } from "./formato.js";
import { escolherPosicao } from "./mapa.js";

const camposDoPoste = ({ endereco, latitude, longitude }) =>
  campo("Endereço", "endereco", { valor: endereco, extra: 'maxlength="200"' }) +
  campo("Latitude", "latitude", { valor: latitude, tipo: "number", extra: 'step="any" min="-90" max="90"' }) +
  campo("Longitude", "longitude", { valor: longitude, tipo: "number", extra: 'step="any" min="-180" max="180"' });

const lerCampos = ({ endereco, latitude, longitude }) => ({
  endereco,
  latitude: Number(latitude),
  longitude: Number(longitude),
});

async function pedirPosicao() {
  avisar("Clique no mapa para marcar a posição. Esc cancela.", { fixo: true });
  const posicao = await escolherPosicao();
  avisar(posicao ? "Posição marcada" : "Escolha cancelada");
  return posicao;
}

export const acoesDePostes = (aoMudar) => ({
  async novoPoste() {
    const posicao = await pedirPosicao();
    if (!posicao) return;
    abrirFormulario({
      titulo: "Novo poste",
      conteudo: campo("Número do poste", "id", { tipo: "number", extra: 'min="1" max="2147483647" step="1"' }) + camposDoPoste(posicao),
      botao: "Cadastrar poste",
      async aoEnviar(dados) {
        const id = Number(dados.id);
        await aoMudar(api.criarPoste({ id, ...lerCampos(dados) }), "Poste cadastrado", () => (estado.posteSelecionado = id));
      },
    });
  },
  editarPoste(id) {
    abrirFormulario({
      titulo: `Editar poste ${id}`,
      conteudo: camposDoPoste(buscarPoste(id)),
      aoEnviar: (dados) => aoMudar(api.editarPoste(id, lerCampos(dados)), "Poste atualizado"),
    });
  },
  async moverPoste(id) {
    const posicao = await pedirPosicao();
    if (posicao) await aoMudar(api.editarPoste(id, posicao), "Poste movido");
  },
  excluirPoste(id) {
    if (!confirm(`Excluir o poste ${id}? Só é possível se ele nunca teve chamados.`)) return;
    return aoMudar(api.excluirPoste(id), "Poste excluído", () => (estado.posteSelecionado = null));
  },
});
