/** Contas: o gestor cria, edita e define senhas provisórias; cada pessoa cuida da própria senha. */
import { api } from "./api.js";
import { estado } from "./estado.js";
import { abrirFormulario, campo } from "./dialogo.js";
import { $, atualizar, avisar, esc } from "./formato.js";

const NOME_PERFIL = { gestor: "Gestor", tecnico: "Técnico" };
const SENHA_NOVA = 'minlength="8" maxlength="200" autocomplete="new-password"';

export function desenharUsuarios() {
  const situacao = (usuario) => {
    if (!usuario.ativo) return '<span class="status offline">Desativado</span>';
    if (usuario.trocarSenha) return '<span class="status aguardando">Senha provisória</span>';
    return '<span class="status normal">Ativo</span>';
  };
  const linhas = estado.usuarios.map((usuario) => {
    const botao = (acao, texto) =>
      `<button class="btn alt small" data-action="${acao}" data-id="${usuario.id}">${texto}</button>`;
    const sou = usuario.id === estado.usuario.id;
    const acoes = sou
      ? botao("editarUsuario", "Editar")
      : botao("editarUsuario", "Editar") +
        botao("definirSenha", "Nova senha") +
        botao("alternarUsuario", usuario.ativo ? "Desativar" : "Reativar");
    return `<tr><td>${esc(usuario.nome)}${sou ? " (você)" : ""}</td><td>${esc(usuario.email)}</td><td>${NOME_PERFIL[usuario.perfil]}</td><td>${situacao(usuario)}</td><td><div class="actions">${acoes}</div></td></tr>`;
  });
  atualizar(
    "usersTable",
    `<table><thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Situação</th><th>Ação</th></tr></thead><tbody>${linhas.join("")}</tbody></table>`,
  );
  if (!estado.usuario) return;
  $("accountName").textContent = estado.usuario.nome;
  $("accountEmail").textContent = estado.usuario.email;
  $("accountRole").textContent = NOME_PERFIL[estado.usuario.perfil];
}

const camposDaConta = (usuario = {}) =>
  campo("Nome", "nome", { valor: usuario.nome, extra: 'maxlength="120"' }) +
  campo("E-mail", "email", { valor: usuario.email, tipo: "email", extra: 'maxlength="200" autocomplete="off"' }) +
  `<label class="field">Perfil<select name="perfil">${Object.entries(NOME_PERFIL)
    .reverse()
    .map(([valor, nome]) => `<option value="${valor}"${usuario.perfil === valor ? " selected" : ""}>${nome}</option>`)
    .join("")}</select></label>`;
const campoProvisoria =
  campo("Senha provisória", "senha", { extra: SENHA_NOVA }) +
  '<p class="muted">Informe esta senha à pessoa. Ela vai criar a própria no próximo acesso, e você não poderá vê-la.</p>';

const buscar = (id) => estado.usuarios.find((usuario) => usuario.id === id);

/** aoMudar: relê os dados, redesenha e avisa. */
export const acoesDeUsuarios = (aoMudar) => ({
  novoUsuario: () =>
    abrirFormulario({
      titulo: "Novo usuário",
      conteudo: camposDaConta() + campoProvisoria,
      botao: "Criar usuário",
      aoEnviar: (dados) => aoMudar(api.criarUsuario(dados), "Usuário criado"),
    }),
  editarUsuario(id) {
    const usuario = buscar(id);
    abrirFormulario({
      titulo: `Editar ${usuario.nome}`,
      conteudo: camposDaConta(usuario),
      aoEnviar: (dados) => aoMudar(api.editarUsuario(id, dados), "Usuário atualizado"),
    });
  },
  definirSenha: (id) =>
    abrirFormulario({
      titulo: `Nova senha para ${buscar(id).nome}`,
      conteudo: campoProvisoria,
      botao: "Definir senha",
      aoEnviar: ({ senha }) => aoMudar(api.definirSenha(id, senha), "Senha provisória definida"),
    }),
  alternarUsuario(id) {
    const { nome, ativo } = buscar(id);
    if (ativo && !confirm(`Desativar ${nome}? A pessoa perde o acesso na hora; o histórico é mantido.`)) return;
    return aoMudar(api.editarUsuario(id, { ativo: !ativo }), ativo ? "Usuário desativado" : "Usuário reativado");
  },
});

/** Usado em "Minha conta" e no primeiro acesso. */
export function iniciarFormularioDeSenha(id, { aoTrocar, aoFalhar }) {
  const formulario = $(id);
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const { senhaAtual, novaSenha, confirmacao } = Object.fromEntries(new FormData(formulario));
    if (novaSenha !== confirmacao) return avisar("A confirmação não é igual à nova senha");
    const botao = formulario.querySelector("[type=submit]");
    botao.disabled = true;
    try {
      const usuario = await api.trocarSenha(senhaAtual, novaSenha);
      formulario.reset();
      await aoTrocar(usuario);
    } catch (erro) {
      aoFalhar(erro);
    } finally {
      botao.disabled = false;
    }
  });
}
