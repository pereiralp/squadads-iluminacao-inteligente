// Testa a API em execução. ATENÇÃO: cria chamados, então use um banco descartável.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';

const API = process.env.API_URL ?? 'http://localhost:3000/api';
const SENHA = process.env.SENHA_DEMO ?? 'demo123';

async function chamar(metodo, rota, { token, corpo } = {}) {
  const arquivo = corpo instanceof FormData;
  const resposta = await fetch(API + rota, {
    method: metodo,
    headers: {
      ...(corpo && !arquivo && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: arquivo ? corpo : corpo && JSON.stringify(corpo),
  });
  return { status: resposta.status, dados: await resposta.json() };
}

const entrar = async (email) =>
  (await chamar('POST', '/auth/login', { corpo: { email, senha: SENHA } })).dados.token;

let gestor, rafael, equipe, idRafael;
before(async () => {
  [gestor, rafael, equipe] = await Promise.all(
    ['carlos', 'rafael', 'equipe'].map((nome) => entrar(`${nome}@firefly.local`)),
  );
  const { dados } = await chamar('GET', '/usuarios', { token: gestor });
  idRafael = dados.find((tecnico) => tecnico.nome === 'Rafael Souza').id;
});

test('login: recusa senha errada, exige token e nunca devolve o hash', async () => {
  const errado = await chamar('POST', '/auth/login', { corpo: { email: 'carlos@firefly.local', senha: 'x' } });
  assert.equal(errado.status, 401);
  assert.equal((await chamar('GET', '/postes')).status, 401);
  assert.equal((await chamar('GET', '/postes', { token: 'invalido' })).status, 401);
  const certo = await chamar('POST', '/auth/login', { corpo: { email: 'carlos@firefly.local', senha: SENHA } });
  assert.equal(certo.status, 200);
  assert.ok(!JSON.stringify(certo.dados).includes('senha'));
});

test('dados iniciais: 9 postes', async () => {
  assert.equal((await chamar('GET', '/postes', { token: rafael })).dados.length, 9);
});

test('lista chamados com e sem filtros, conforme o perfil', async () => {
  const listar = (token, filtro = '') => chamar('GET', `/chamados${filtro}`, { token });
  const todos = await listar(gestor);
  assert.equal(todos.status, 200);
  assert.ok(todos.dados.length >= 5);
  const altas = await listar(gestor, '?prioridade=alta&status=aguardando');
  assert.ok(altas.dados.length > 0 && altas.dados.length < todos.dados.length);
  assert.ok(altas.dados.every((c) => c.prioridade === 'alta' && c.status === 'aguardando'));
  assert.equal((await listar(gestor, '?status=invalido')).status, 400);
  const doRafael = await listar(rafael);
  assert.equal(doRafael.status, 200);
  assert.ok(doRafael.dados.every((c) => c.tecnicoId === idRafael));
});

test('valida entrada e registros inexistentes', async () => {
  const abrir = (corpo) => chamar('POST', '/chamados', { token: gestor, corpo });
  assert.equal((await abrir({ posteId: 'abc', problema: '', prioridade: 'x' })).status, 400);
  assert.equal((await abrir({ posteId: 9999, problema: 'x', prioridade: 'alta' })).status, 404);
  assert.equal((await chamar('GET', '/chamados/99999', { token: gestor })).status, 404);
});

test('fluxo completo: falha, aprovação, atendimento e poste normalizado', async () => {
  assert.equal((await chamar('POST', '/postes/115/simular-falha', { token: rafael })).status, 403);

  const aberto = await chamar('POST', '/postes/115/simular-falha', { token: gestor });
  assert.equal(aberto.status, 201);
  assert.equal(aberto.dados.poste.status, 'falha');
  assert.equal(aberto.dados.poste.luminosidade, 0);

  const id = aberto.dados.id;
  const agir = (acao, token, corpo) => chamar('POST', `/chamados/${id}/${acao}`, { token, corpo });

  assert.equal((await chamar('GET', `/chamados/${id}`, { token: rafael })).status, 404, 'ainda não é do Rafael');
  assert.equal((await agir('aprovar', gestor, { tecnicoId: 1 })).status, 400, 'gestor não é técnico');
  assert.equal((await agir('aprovar', gestor, { tecnicoId: idRafael })).dados.status, 'aprovado');
  assert.equal((await agir('iniciar', equipe)).status, 403, 'chamado de outro técnico');
  assert.equal((await agir('iniciar', rafael)).dados.poste.status, 'manutencao');
  assert.equal((await agir('pausar', rafael)).dados.status, 'pendente_peca');
  assert.equal((await agir('retomar', rafael)).dados.status, 'em_atendimento');

  const checklist = { diagnosticoRealizado: true, circuitoVerificado: false };
  assert.equal((await agir('finalizar', rafael, checklist)).status, 409);
  const fim = await agir('finalizar', rafael, { ...checklist, circuitoVerificado: true });
  assert.equal(fim.dados.status, 'resolvido');
  assert.equal(fim.dados.poste.status, 'normal');
  assert.equal(fim.dados.poste.luminosidade, 95);
  const { dados: pagina } = await chamar('GET', `/chamados/${id}`, { token: rafael });
  assert.deepEqual(
    pagina.historico.map((item) => item.acao),
    ['abrir', 'aprovar', 'iniciar', 'pausar', 'retomar', 'finalizar'],
  );
});

test('pedidos simultâneos abrem um único chamado por poste', async () => {
  const corpo = { posteId: 207, problema: 'Teste', prioridade: 'baixa' };
  const respostas = await Promise.all(
    Array.from({ length: 5 }, () => chamar('POST', '/chamados', { token: gestor, corpo })),
  );
  assert.deepEqual(respostas.map((r) => r.status).sort(), [201, 409, 409, 409, 409]);
  const { id } = respostas.find((r) => r.status === 201).dados;
  const cancelado = await chamar('POST', `/chamados/${id}/cancelar`, { token: gestor });
  assert.equal(cancelado.dados.status, 'cancelado');
  assert.equal(cancelado.dados.poste.status, 'normal');
});

test('usuários: só o gestor gerencia, e nenhuma resposta traz senha', async () => {
  assert.equal((await chamar('GET', '/usuarios', { token: rafael })).status, 403);
  const lista = await chamar('GET', '/usuarios', { token: gestor });
  assert.ok(!/hash|sessao|"senha"/i.test(JSON.stringify(lista.dados)));
  const novo = { nome: 'Ana', email: 'ANA@firefly.local ', perfil: 'tecnico', senha: 'provisoria1' };
  assert.equal((await chamar('POST', '/usuarios', { token: rafael, corpo: novo })).status, 403);
  assert.equal((await chamar('POST', '/usuarios', { token: gestor, corpo: { ...novo, senha: 'curta' } })).status, 400);
  assert.equal((await chamar('POST', '/usuarios', { token: gestor, corpo: { ...novo, ativo: true } })).status, 400);
  const criado = await chamar('POST', '/usuarios', { token: gestor, corpo: novo });
  assert.equal(criado.status, 201);
  assert.equal(criado.dados.email, 'ana@firefly.local');
  assert.ok(!/hash|provisoria1/i.test(JSON.stringify(criado.dados)));
  assert.equal((await chamar('POST', '/usuarios', { token: gestor, corpo: novo })).status, 409);
});

test('senha provisória: bloqueia o sistema até a pessoa criar a própria', async () => {
  const { dados } = await chamar('POST', '/auth/login', { corpo: { email: 'ana@firefly.local', senha: 'provisoria1' } });
  assert.equal(dados.usuario.trocarSenha, true);
  assert.equal((await chamar('GET', '/chamados', { token: dados.token })).status, 403);
  assert.equal((await chamar('GET', '/auth/eu', { token: dados.token })).status, 200);

  const trocar = (token, senhaAtual, novaSenha) =>
    chamar('POST', '/auth/senha', { token, corpo: { senhaAtual, novaSenha } });
  assert.equal((await trocar(dados.token, 'errada', 'minhasenha1')).status, 400);
  assert.equal((await trocar(dados.token, 'provisoria1', 'provisoria1')).status, 400);
  const nova = await trocar(dados.token, 'provisoria1', 'minhasenha1');
  assert.equal(nova.status, 200);
  assert.equal((await chamar('GET', '/chamados', { token: nova.dados.token })).status, 200);
  assert.equal((await chamar('GET', '/chamados', { token: dados.token })).status, 401, 'sessão antiga cai');

  // O gestor redefine: a sessão da pessoa cai e a senha volta a ser provisória.
  const redefinir = (id, senha) => chamar('POST', `/usuarios/${id}/senha`, { token: gestor, corpo: { senha } });
  const redefinida = await redefinir(dados.usuario.id, 'provisoria2');
  assert.equal(redefinida.dados.trocarSenha, true);
  assert.equal((await chamar('GET', '/auth/eu', { token: nova.dados.token })).status, 401);
  assert.equal((await redefinir(1, 'provisoria2')).status, 409, 'a própria senha exige a atual');
  assert.equal((await redefinir(9999, 'provisoria2')).status, 404);
});

test('editar e desativar usuários preserva o acesso de gestor e os chamados', async () => {
  const editar = (id, corpo, token = gestor) => chamar('PATCH', `/usuarios/${id}`, { token, corpo });
  assert.equal((await editar(1, { ativo: false })).status, 409, 'não desativa a si mesmo');
  assert.equal((await editar(1, { perfil: 'tecnico' })).status, 409, 'não rebaixa a si mesmo');
  assert.equal((await editar(1, { nome: 'X' }, rafael)).status, 403);
  assert.equal((await editar(idRafael, { nome: null })).status, 400);
  assert.equal((await editar(idRafael, { email: 'carlos@firefly.local' })).status, 409);
  assert.equal((await editar(idRafael, { nome: ' Rafael S. ' })).dados.nome, 'Rafael S.');
  assert.equal((await editar(idRafael, { nome: 'Rafael Souza' })).status, 200);

  const { dados: chamado } = await chamar('POST', '/postes/310/simular-falha', { token: gestor });
  const agir = (acao, corpo, token = gestor) => chamar('POST', `/chamados/${chamado.id}/${acao}`, { token, corpo });
  const { dados: usuarios } = await chamar('GET', '/usuarios', { token: gestor });
  const ana = usuarios.find((u) => u.nome === 'Ana');
  assert.equal((await agir('aprovar', { tecnicoId: ana.id })).status, 200);
  assert.equal((await editar(ana.id, { ativo: false })).status, 409, 'tem chamado ativo');
  assert.equal((await agir('reatribuir', { tecnicoId: idRafael })).dados.tecnico.nome, 'Rafael Souza');
  await agir('iniciar', undefined, rafael);
  assert.equal((await agir('reatribuir', { tecnicoId: ana.id })).dados.status, 'aprovado', 'vale durante o atendimento');
  await agir('cancelar');
  assert.equal((await editar(ana.id, { ativo: false })).dados.ativo, false);
  const login = await chamar('POST', '/auth/login', { corpo: { email: 'ana@firefly.local', senha: 'provisoria2' } });
  assert.equal(login.status, 401, 'desativado não entra');
  const outro = await chamar('POST', '/postes/310/simular-falha', { token: gestor });
  const aprovar = await chamar('POST', `/chamados/${outro.dados.id}/aprovar`, { token: gestor, corpo: { tecnicoId: ana.id } });
  assert.equal(aprovar.status, 400, 'desativado não recebe chamado');
  await chamar('POST', `/chamados/${outro.dados.id}/cancelar`, { token: gestor });
});

test('postes: gestor cadastra, edita e exclui; com histórico não exclui', async () => {
  const novo = { id: 501, endereco: 'Praça do Rosário', latitude: -20.7551, longitude: -42.8811 };
  const criar = (corpo, token = gestor) => chamar('POST', '/postes', { token, corpo });
  assert.equal((await criar(novo, rafael)).status, 403);
  assert.equal((await criar({ ...novo, latitude: 200 })).status, 400);
  assert.equal((await criar({ ...novo, id: 99999999999 })).status, 400);
  const criado = await criar(novo);
  assert.equal(criado.status, 201);
  assert.equal(criado.dados.status, 'normal');
  assert.equal((await criar(novo)).status, 409);
  const editado = await chamar('PATCH', '/postes/501', { token: gestor, corpo: { latitude: -20.756 } });
  assert.equal(editado.dados.latitude, -20.756);
  assert.equal(editado.dados.endereco, 'Praça do Rosário');
  assert.equal((await chamar('PATCH', '/postes/501', { token: gestor, corpo: { status: 'falha' } })).status, 400);
  assert.equal((await chamar('DELETE', '/postes/501', { token: rafael })).status, 403);
  assert.equal((await chamar('DELETE', '/postes/501', { token: gestor })).status, 200);
  assert.equal((await chamar('DELETE', '/postes/184', { token: gestor })).status, 409);
  assert.equal((await chamar('GET', '/postes/99999999999', { token: gestor })).status, 400);
});

test('página do chamado: comentários e fotos só para quem participa', async () => {
  const { dados: aberto } = await chamar('POST', '/postes/404/simular-falha', { token: gestor });
  const rota = `/chamados/${aberto.id}`;
  await chamar('POST', `${rota}/aprovar`, { token: gestor, corpo: { tecnicoId: idRafael } });

  const comentar = (token, texto) => chamar('POST', `${rota}/comentarios`, { token, corpo: { texto } });
  assert.equal((await comentar(rafael, 'Chego às 14h')).status, 201);
  assert.equal((await comentar(gestor, 'Ok')).dados.comentarios.length, 2);
  assert.equal((await comentar(gestor, '   ')).status, 400);
  assert.equal((await comentar(equipe, 'Oi')).status, 404);

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const enviar = (token, conteudo, momento = 'antes') => {
    const corpo = new FormData();
    corpo.set('momento', momento);
    corpo.set('arquivo', new Blob([conteudo], { type: 'image/png' }), 'foto.png');
    return chamar('POST', `${rota}/fotos`, { token, corpo });
  };
  const enviada = await enviar(rafael, png);
  assert.equal(enviada.status, 201);
  const [foto] = enviada.dados.fotos;
  assert.equal(foto.momento, 'antes');
  assert.equal(foto.dados, undefined, 'a listagem não carrega a imagem');
  assert.equal((await enviar(gestor, png)).status, 403);
  assert.equal((await enviar(equipe, png)).status, 404);
  assert.equal((await enviar(rafael, '<svg onload="alert(1)"/>')).status, 400);
  assert.equal((await enviar(rafael, png, 'durante')).status, 400);
  assert.equal((await enviar(rafael, Buffer.alloc(5.5 * 1024 * 1024))).status, 413);
  for (let i = 0; i < 5; i++) assert.equal((await enviar(rafael, png, 'depois')).status, 201);
  assert.equal((await enviar(rafael, png)).status, 409, 'limite de fotos');

  const baixar = (token) => fetch(`${API}/fotos/${foto.id}`, { headers: token && { Authorization: `Bearer ${token}` } });
  const imagem = await baixar(gestor);
  assert.equal(imagem.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await imagem.arrayBuffer()), png);
  assert.equal((await baixar(equipe)).status, 404);
  assert.equal((await baixar()).status, 401);

  const { dados } = await chamar('GET', rota, { token: gestor });
  assert.deepEqual(dados.historico.map((item) => item.usuario.nome), ['Carlos Mendes', 'Carlos Mendes']);
  assert.ok(!/@firefly|hash/i.test(JSON.stringify(dados)), 'não expõe dados da conta');
});

test('relatório calcula os números do período', async () => {
  const gerar = (inicio, fim, token = gestor) => chamar('GET', `/relatorios?inicio=${inicio}&fim=${fim}`, { token });
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const { status, dados } = await gerar(hoje, hoje);
  assert.equal(status, 200);
  const { dados: chamados } = await chamar('GET', '/chamados', { token: gestor });
  assert.equal(dados.abertos, chamados.length);
  assert.equal(dados.resolvidos, chamados.filter((c) => c.status === 'resolvido').length);
  assert.equal(dados.porStatus.reduce((soma, s) => soma + s.total, 0), dados.abertos);
  assert.equal(typeof dados.horasReparo, 'number');
  assert.equal(dados.porTecnico[0].nome, 'Rafael Souza');
  const vazio = await gerar('2020-01-01', '2020-01-31');
  assert.equal(vazio.dados.abertos, 0);
  assert.equal(vazio.dados.horasReparo, null);
  assert.equal((await gerar('2026-02-31', '2026-03-01')).status, 400);
  assert.equal((await gerar('2026-03-02', '2026-03-01')).status, 400);
  assert.equal((await gerar(hoje, hoje, rafael)).status, 403);
});
