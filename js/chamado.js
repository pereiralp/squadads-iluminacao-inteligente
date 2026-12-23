/** Página de um chamado: linha do tempo, comentários e fotos. */
import { api } from "./api.js";
import { ehGestor, estado, estaAtivo } from "./estado.js";
import { $, atualizar, avisar, dataHora, esc, nomePrioridade, selo } from "./formato.js";
import { botoesGestor } from "./telas.js";

const NOME_ACAO = {
  abrir: "Chamado aberto",
  aprovar: "Aprovado e atribuído",
  reatribuir: "Reatribuído a outro técnico",
  rejeitar: "Rejeitado",
  cancelar: "Cancelado",
  iniciar: "Atendimento iniciado",
  pausar: "Pausado: aguardando peça",
  retomar: "Atendimento retomado",
  finalizar: "Atendimento concluído",
};
const LADO_MAXIMO_FOTO = 1600;

export function desenharChamado() {
  const chamado = estado.chamadoAberto;
  $("ticketForms").classList.toggle("hidden", !chamado);
  if (!chamado) {
    atualizar("ticketHead", '<p class="empty">Este chamado não está disponível.</p>');
    for (const id of ["ticketTimeline", "ticketPhotos"]) atualizar(id, "");
    return;
  }
  const dados = [
    ["Status", selo(chamado.status)],
    ["Prioridade", nomePrioridade(chamado.prioridade)],
    ["Técnico", esc(chamado.tecnico?.nome ?? "A definir")],
    ["Origem", chamado.origem === "manual" ? "Abertura manual" : "Sensor simulado"],
  ];
  const anotacoes = [chamado.motivo, chamado.observacao].filter(Boolean);
  atualizar(
    "ticketHead",
    `<h2>Chamado #${chamado.id} — ${esc(chamado.problema)}</h2><p class="muted">Poste ${chamado.posteId} · ${esc(chamado.poste.endereco)}</p><div class="detail">${dados.map(([nome, valor]) => `<div>${nome}<strong>${valor}</strong></div>`).join("")}</div>${anotacoes.map((texto) => `<p class="notice">${esc(texto)}</p>`).join("")}<div class="actions">${botoesGestor(chamado)}</div>`,
  );
  atualizar("ticketTimeline", linhaDoTempo(chamado));
  desenharFotos(chamado);
  $("photoForm").classList.toggle("hidden", ehGestor() || !estaAtivo(chamado));
}

function linhaDoTempo({ criadoEm, historico, comentarios }) {
  const eventos = historico.map((item) => ({
    quando: item.criadoEm,
    autor: item.usuario.nome,
    texto: `<b>${NOME_ACAO[item.acao] ?? esc(item.acao)}</b>`,
  }));
  // Os chamados de demonstração nascem com o banco, sem ninguém registrado como autor.
  if (historico[0]?.acao !== "abrir") eventos.push({ quando: criadoEm, autor: "Sistema", texto: `<b>${NOME_ACAO.abrir}</b>` });
  const falas = comentarios.map((item) => ({
    quando: item.criadoEm,
    autor: item.usuario.nome,
    texto: esc(item.texto),
    classe: "comentario",
  }));
  return [...eventos, ...falas]
    .sort((a, b) => a.quando.localeCompare(b.quando))
    .map(
      ({ quando, autor, texto, classe = "" }) =>
        `<li class="${classe}">${texto}<small>${esc(autor)} · ${dataHora(quando)}</small></li>`,
    )
    .join("");
}

/* ---------- Fotos ---------- */

// A foto exige login, então é baixada com o token e guardada aqui em vez de usar o endereço direto.
const fotosBaixadas = new Map();

export function esquecerFotos() {
  fotosBaixadas.forEach((url) => URL.revokeObjectURL(url));
  fotosBaixadas.clear();
}

function desenharFotos({ fotos }) {
  const grupo = (momento, titulo) => {
    const itens = fotos.filter((foto) => foto.momento === momento);
    const imagens = itens.map(
      (foto) =>
        `<figure><img data-foto="${foto.id}" alt="${titulo} do reparo, por ${esc(foto.usuario.nome)}" /><figcaption>${dataHora(foto.criadoEm)}</figcaption></figure>`,
    );
    return `<div><h3>${titulo}</h3><div class="fotos">${imagens.join("") || '<p class="muted">Nenhuma foto</p>'}</div></div>`;
  };
  atualizar("ticketPhotos", grupo("antes", "Antes") + grupo("depois", "Depois"));
  document.querySelectorAll("#ticketPhotos img:not([src])").forEach(carregarImagem);
}

async function carregarImagem(imagem) {
  const id = Number(imagem.dataset.foto);
  try {
    if (!fotosBaixadas.has(id)) fotosBaixadas.set(id, URL.createObjectURL(await api.foto(id)));
    imagem.src = fotosBaixadas.get(id);
  } catch {
    imagem.alt = "Não foi possível carregar a foto";
  }
}

/** Reduz a foto antes do envio. Redesenhar também remove a localização gravada pelo celular. */
async function prepararFoto(arquivo) {
  const original = await createImageBitmap(arquivo).catch(() => {
    throw new Error("Não foi possível ler esta imagem. Use JPG ou PNG.");
  });
  const escala = Math.min(1, LADO_MAXIMO_FOTO / Math.max(original.width, original.height));
  const tela = Object.assign(document.createElement("canvas"), {
    width: Math.round(original.width * escala),
    height: Math.round(original.height * escala),
  });
  tela.getContext("2d").drawImage(original, 0, 0, tela.width, tela.height);
  return new Promise((pronto) => tela.toBlob(pronto, "image/jpeg", 0.8));
}

/* ---------- Formulários ---------- */

export function iniciarChamado({ aoMudar, aoFalhar }) {
  const aoEnviar = (id, enviar) => {
    const formulario = $(id);
    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const botao = formulario.querySelector("[type=submit]");
      botao.disabled = true;
      try {
        await enviar(estado.chamadoAberto.id, formulario);
        formulario.reset();
      } catch (erro) {
        if (erro.status === undefined) avisar(erro.message);
        else aoFalhar(erro);
      } finally {
        botao.disabled = false;
      }
    });
  };
  aoEnviar("commentForm", (id, form) => aoMudar(api.comentar(id, form.texto.value.trim()), "Comentário publicado"));
  aoEnviar("photoForm", async (id, form) => {
    avisar("Enviando foto…", { fixo: true });
    const foto = await prepararFoto(form.arquivo.files[0]);
    await aoMudar(api.anexarFoto(id, form.momento.value, foto), "Foto anexada");
  });
}
