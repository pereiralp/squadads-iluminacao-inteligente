import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RegraVioladaError, SemPermissaoError } from '../../../comum/erros.js';
import {
  executarAcao,
  STATUS_CHAMADO,
  type Acao,
  type EstadoChamado,
  type StatusChamado,
} from './chamado.js';

const gestor = { id: 1, perfil: 'gestor' } as const;
const tecnico = { id: 2, perfil: 'tecnico' } as const;
const agora = new Date('2026-01-01T12:00:00Z');
const em = (status: StatusChamado, tecnicoId: number | null = 2): EstadoChamado => ({ status, tecnicoId });
const finalizar: Acao = { tipo: 'finalizar', diagnosticoRealizado: true, circuitoVerificado: true };

test('fluxo completo: aprovar, iniciar, pausar, retomar e finalizar', () => {
  const aprovado = executarAcao(em('aguardando', null), { tipo: 'aprovar', tecnicoId: 2 }, gestor, agora);
  assert.deepEqual(aprovado, { chamado: { status: 'aprovado', tecnicoId: 2, aprovadoEm: agora } });

  const iniciado = executarAcao(em('aprovado'), { tipo: 'iniciar' }, tecnico, agora);
  assert.equal(iniciado.chamado.status, 'em_atendimento');
  assert.equal(iniciado.poste?.status, 'manutencao');

  assert.equal(executarAcao(em('em_atendimento'), { tipo: 'pausar' }, tecnico, agora).chamado.status, 'pendente_peca');
  assert.equal(executarAcao(em('pendente_peca'), { tipo: 'retomar' }, tecnico, agora).chamado.status, 'em_atendimento');

  const fim = executarAcao(em('em_atendimento'), finalizar, tecnico, agora);
  assert.equal(fim.chamado.status, 'resolvido');
  assert.deepEqual(fim.poste, { status: 'normal', problema: '', luminosidade: 95 });
});

test('cada ação só é aceita a partir dos status permitidos', () => {
  const casos: [Acao, StatusChamado[]][] = [
    [{ tipo: 'aprovar', tecnicoId: 2 }, ['aguardando']],
    [{ tipo: 'reatribuir', tecnicoId: 3 }, ['aprovado', 'em_atendimento', 'pendente_peca']],
    [{ tipo: 'rejeitar' }, ['aguardando']],
    [{ tipo: 'cancelar' }, ['aguardando', 'aprovado']],
    [{ tipo: 'iniciar' }, ['aprovado']],
    [{ tipo: 'pausar' }, ['em_atendimento']],
    [{ tipo: 'retomar' }, ['pendente_peca']],
    [finalizar, ['em_atendimento']],
  ];
  const doGestor = ['aprovar', 'reatribuir', 'rejeitar', 'cancelar'];
  for (const [acao, permitidos] of casos) {
    const ator = doGestor.includes(acao.tipo) ? gestor : tecnico;
    for (const status of STATUS_CHAMADO) {
      const executar = () => executarAcao(em(status), acao, ator, agora);
      if (permitidos.includes(status)) assert.doesNotThrow(executar, `${acao.tipo} em ${status}`);
      else assert.throws(executar, RegraVioladaError, `${acao.tipo} em ${status}`);
    }
  }
});

test('perfil errado ou outro técnico não pode agir', () => {
  assert.throws(() => executarAcao(em('aguardando'), { tipo: 'aprovar', tecnicoId: 2 }, tecnico, agora), SemPermissaoError);
  assert.throws(() => executarAcao(em('aprovado'), { tipo: 'iniciar' }, gestor, agora), SemPermissaoError);
  assert.throws(() => executarAcao(em('aprovado', 99), { tipo: 'iniciar' }, tecnico, agora), SemPermissaoError);
});

test('reatribuir exige um técnico diferente', () => {
  assert.throws(() => executarAcao(em('aprovado'), { tipo: 'reatribuir', tecnicoId: 2 }, gestor, agora), RegraVioladaError);
});

test('não finaliza com checklist incompleto', () => {
  assert.throws(
    () => executarAcao(em('em_atendimento'), { ...finalizar, circuitoVerificado: false }, tecnico, agora),
    RegraVioladaError,
  );
});
