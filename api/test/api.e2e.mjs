// Testa a API em execução. ATENÇÃO: cria chamados, então use um banco descartável.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';

const API = process.env.API_URL ?? 'http://localhost:3000/api';
const SENHA = process.env.SENHA_DEMO ?? 'demo123';

async function chamar(metodo, rota, { token, corpo } = {}) {
  const resposta = await fetch(API + rota, {
    method: metodo,
    headers: {
      ...(corpo && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: corpo && JSON.stringify(corpo),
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
  const { dados } = await chamar('GET', '/tecnicos', { token: gestor });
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
  assert.deepEqual(
    fim.dados.historico.map((item) => item.acao),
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
