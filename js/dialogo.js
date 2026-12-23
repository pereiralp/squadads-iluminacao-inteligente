/** Janela com formulário. Os erros aparecem dentro dela, sem perder o que foi digitado. */
import { $, esc } from "./formato.js";

export const campo = (rotulo, nome, { valor = "", tipo = "text", extra = "" } = {}) =>
  `<label class="field">${rotulo}<input name="${nome}" type="${tipo}" value="${esc(valor)}" required ${extra} /></label>`;

export function abrirFormulario({ titulo, conteudo, botao = "Salvar", aoEnviar }) {
  const dialogo = $("dialogo");
  dialogo.innerHTML = `<form method="dialog"><h2>${esc(titulo)}</h2>${conteudo}<p class="dialogo-erro" role="alert"></p><div class="actions"><button class="btn" type="submit">${botao}</button><button class="btn alt" type="button" data-fechar>Cancelar</button></div></form>`;
  const formulario = dialogo.querySelector("form");
  const enviar = formulario.querySelector("[type=submit]");

  dialogo.querySelector("[data-fechar]").addEventListener("click", fecharDialogo);
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    enviar.disabled = true;
    try {
      await aoEnviar(Object.fromEntries(new FormData(formulario)));
      fecharDialogo();
    } catch (erro) {
      if (erro.status === undefined) console.error(erro);
      dialogo.querySelector(".dialogo-erro").textContent = erro.message;
    } finally {
      enviar.disabled = false;
    }
  });
  dialogo.showModal();
}

export const fecharDialogo = () => $("dialogo").close();
