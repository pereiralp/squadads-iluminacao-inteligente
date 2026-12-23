/** Ponto de entrada: login, navegação, cliques e atualização automática. */
import { acoes, alterar } from "./acoes.js";
import { api, sessao } from "./api.js";
import { esquecerFotos, iniciarChamado } from "./chamado.js";
import { fecharDialogo } from "./dialogo.js";
import { carregarDados, ehGestor, estado, limparEstado } from "./estado.js";
import { iniciarEnergia, renderEnergyCharts } from "./energia.js";
import { $, avisar } from "./formato.js";
import { cancelarEscolha, iniciarMapa, localizarPoste, refreshMapSize } from "./mapa.js";
import { carregarRelatorio, iniciarRelatorios } from "./relatorios.js";
import { appTecnico, desenharTelas, detalhePoste, tabelaChamados, tabelaPostes } from "./telas.js";
import { iniciarFormularioDeSenha } from "./usuarios.js";

const INTERVALO_ATUALIZACAO_MS = 5000;
const PAGINAS_DO_TECNICO = ["tecnico", "dashboard", "energia", "conta", "chamado"];
const TITULOS = {
  dashboard: "Dashboard geral",
  monitoramento: "Mapa inteligente",
  iluminacao: "Iluminação",
  energia: "Energia solar",
  manutencao: "Manutenção / Falhas",
  relatorios: "Relatórios",
  alertas: "Alertas",
  tecnico: "App mobile do técnico",
  usuarios: "Usuários",
  conta: "Minha conta",
  chamado: "Chamado",
};

const podeAbrir = (pagina) => ehGestor() || PAGINAS_DO_TECNICO.includes(pagina);

function navegar(pagina) {
  if (!podeAbrir(pagina)) return avisar("Área restrita ao gestor");
  cancelarEscolha();
  if (pagina !== "chamado") estado.chamadoAbertoId = estado.chamadoAberto = null;
  document.querySelectorAll(".section").forEach((s) => s.classList.toggle("active", s.id === pagina));
  document.querySelectorAll(".nav").forEach((b) => b.classList.toggle("active", b.dataset.page === pagina));
  $("pageTitle").textContent = TITULOS[pagina];
  desenharTelas();
  refreshMapSize();
  setTimeout(renderEnergyCharts, 120);
  if (pagina === "relatorios") carregarRelatorio().catch(tratarErro);
}

/* ---------- Sessão ---------- */

async function abrirSistema(usuario) {
  $("loginForm").classList.toggle("hidden", usuario.trocarSenha);
  $("firstPasswordForm").classList.toggle("hidden", !usuario.trocarSenha);
  if (usuario.trocarSenha) return avisar("Crie a sua senha para continuar");

  estado.usuario = usuario;
  await carregarDados();
  const perfil = ehGestor() ? "Gestor" : "Técnico";
  $("userLabel").textContent = `${usuario.nome} • ${perfil}`;
  $("headerName").textContent = usuario.nome;
  $("rolePill").textContent = perfil;
  $("avatar").textContent = usuario.nome[0];
  document.querySelectorAll(".nav").forEach((b) => (b.style.display = podeAbrir(b.dataset.page) ? "" : "none"));
  $("login").classList.add("hidden");
  $("app").classList.remove("hidden");
  navegar(ehGestor() ? "dashboard" : "tecnico");
}

function sair() {
  sessao.encerrar();
  limparEstado();
  esquecerFotos();
  fecharDialogo();
  cancelarEscolha();
  document.querySelectorAll("form").forEach((formulario) => formulario.reset());
  $("firstPasswordForm").classList.add("hidden");
  $("loginForm").classList.remove("hidden");
  $("app").classList.add("hidden");
  $("login").classList.remove("hidden");
}

function tratarErro(erro) {
  if (erro.status === undefined) console.error(erro);
  if (erro.status === 401 && estado.usuario) sair();
  avisar(erro.status === undefined ? "Algo deu errado. Recarregue a página." : erro.message);
}

$("loginForm").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  $("loginBtn").disabled = true;
  try {
    await abrirSistema(await api.entrar($("loginEmail").value.trim(), $("password").value));
  } catch (erro) {
    tratarErro(erro);
  } finally {
    $("loginBtn").disabled = false;
  }
});
$("logoutBtn").addEventListener("click", sair);
$("firstPasswordExit").addEventListener("click", sair);
iniciarFormularioDeSenha("firstPasswordForm", { aoTrocar: abrirSistema, aoFalhar: tratarErro });
iniciarFormularioDeSenha("passwordForm", { aoTrocar: () => avisar("Senha alterada"), aoFalhar: tratarErro });

/* ---------- Cliques ---------- */

function abrirNoMapa(id) {
  estado.posteSelecionado = id;
  navegar("monitoramento");
  localizarPoste(id);
}

const acoesDeTela = {
  localizarPoste: abrirNoMapa,
  async abrirChamado(id) {
    estado.chamadoAbertoId = id;
    await carregarDados();
    navegar("chamado");
  },
  voltarDoChamado: () => navegar(ehGestor() ? "manutencao" : "tecnico"),
  abrirOrdem(id) {
    estado.chamadoSelecionado = id;
    appTecnico();
  },
};

document.addEventListener("click", async (evento) => {
  const pagina = evento.target.closest("[data-page]");
  if (pagina) return navegar(pagina.dataset.page);

  const alvo = evento.target.closest("[data-action]");
  if (!alvo) {
    const linha = evento.target.closest("[data-focus-post]");
    if (linha) abrirNoMapa(Number(linha.dataset.focusPost));
    return;
  }
  const { action, id } = alvo.dataset;
  alvo.disabled = true; // evita clique duplo enquanto a API responde
  try {
    await (acoesDeTela[action] ?? acoes[action])(Number(id), alvo);
  } catch (erro) {
    tratarErro(erro);
  } finally {
    alvo.disabled = false;
  }
});

document.addEventListener("keydown", (evento) => {
  if (evento.key !== "Enter" && evento.key !== " ") return;
  if (!evento.target.matches?.("[data-focus-post]")) return;
  evento.preventDefault();
  abrirNoMapa(Number(evento.target.dataset.focusPost));
});

$("bellBtn").addEventListener("click", () => navegar("alertas"));
$("filterTicket").addEventListener("change", tabelaChamados);
$("filterPriority").addEventListener("change", tabelaChamados);
$("filterMobile").addEventListener("change", appTecnico);

/* ---------- Atualização automática ---------- */

let semConexao = false;
async function atualizarPeriodicamente() {
  if (estado.usuario && !document.hidden) {
    try {
      await carregarDados();
      if (estado.usuario) desenharTelas();
      if (semConexao) avisar("Conexão restabelecida");
      semConexao = false;
    } catch (erro) {
      semConexao = erro.status === 0 || erro.status >= 500;
      if (semConexao) avisar(erro.message, { fixo: true });
      else {
        // A conta foi desativada, mudou de perfil ou recebeu nova senha.
        if (erro.status === 403) sair();
        tratarErro(erro);
      }
    }
  }
  setTimeout(atualizarPeriodicamente, INTERVALO_ATUALIZACAO_MS);
}

/* ---------- Início ---------- */

iniciarMapa({
  aoSelecionarPoste(id, abrirMonitoramento) {
    estado.posteSelecionado = id;
    if (abrirMonitoramento) navegar("monitoramento");
    else detalhePoste();
  },
  aoFiltrar: tabelaPostes,
});
iniciarEnergia();
iniciarRelatorios({ aoFalhar: tratarErro });
iniciarChamado({ aoMudar: alterar, aoFalhar: tratarErro });
if (sessao.existe()) {
  try {
    await abrirSistema(await api.usuarioAtual());
  } catch (erro) {
    if (erro.status === 401) sair();
    tratarErro(erro);
  }
}
atualizarPeriodicamente();
