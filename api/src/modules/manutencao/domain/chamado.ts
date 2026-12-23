import { RegraVioladaError, SemPermissaoError } from '../../../comum/erros.js';
import type { StatusPoste } from '../../ativos/domain/status-poste.js';
import type { Ator, Perfil } from '../../identidade/domain/ator.js';

/**
 * Regras do fluxo de chamados. Não conhece banco, HTTP nem NestJS:
 * recebe o estado atual e devolve o que deve mudar.
 */
export const STATUS_CHAMADO = [
  'aguardando',
  'aprovado',
  'em_atendimento',
  'pendente_peca',
  'resolvido',
  'rejeitado',
  'cancelado',
] as const;
export type StatusChamado = (typeof STATUS_CHAMADO)[number];

export const PRIORIDADES = ['critica', 'alta', 'media', 'baixa'] as const;
export type Prioridade = (typeof PRIORIDADES)[number];

export const STATUS_ENCERRADOS: readonly StatusChamado[] = ['resolvido', 'rejeitado', 'cancelado'];

export type Acao =
  | { tipo: 'aprovar'; tecnicoId: number }
  | { tipo: 'reatribuir'; tecnicoId: number }
  | { tipo: 'rejeitar'; motivo?: string }
  | { tipo: 'cancelar'; motivo?: string }
  | { tipo: 'iniciar' }
  | { tipo: 'pausar'; motivo?: string }
  | { tipo: 'retomar' }
  | { tipo: 'finalizar'; diagnosticoRealizado: boolean; circuitoVerificado: boolean; observacao?: string };

export interface EstadoChamado {
  status: StatusChamado;
  tecnicoId: number | null;
}

export interface MudancaChamado {
  status: StatusChamado;
  tecnicoId?: number;
  motivo?: string;
  observacao?: string;
  aprovadoEm?: Date;
  iniciadoEm?: Date;
  finalizadoEm?: Date;
}

export interface MudancaPoste {
  status: StatusPoste;
  problema?: string;
  luminosidade?: number;
}

export interface Resultado {
  chamado: MudancaChamado;
  poste?: MudancaPoste;
}

const FLUXO: Record<Acao['tipo'], { perfil: Perfil; de: StatusChamado[]; para: StatusChamado }> = {
  aprovar: { perfil: 'gestor', de: ['aguardando'], para: 'aprovado' },
  // Volta para "aprovado": quem assume precisa iniciar o próprio atendimento.
  reatribuir: { perfil: 'gestor', de: ['aprovado', 'em_atendimento', 'pendente_peca'], para: 'aprovado' },
  rejeitar: { perfil: 'gestor', de: ['aguardando'], para: 'rejeitado' },
  cancelar: { perfil: 'gestor', de: ['aguardando', 'aprovado'], para: 'cancelado' },
  iniciar: { perfil: 'tecnico', de: ['aprovado'], para: 'em_atendimento' },
  pausar: { perfil: 'tecnico', de: ['em_atendimento'], para: 'pendente_peca' },
  retomar: { perfil: 'tecnico', de: ['pendente_peca'], para: 'em_atendimento' },
  finalizar: { perfil: 'tecnico', de: ['em_atendimento'], para: 'resolvido' },
};

const LUMINOSIDADE_APOS_REPARO = 95;

export function executarAcao(chamado: EstadoChamado, acao: Acao, ator: Ator, agora: Date): Resultado {
  const regra = FLUXO[acao.tipo];
  if (ator.perfil !== regra.perfil) {
    throw new SemPermissaoError(`Apenas o perfil ${regra.perfil} pode ${acao.tipo} chamados`);
  }
  if (ator.perfil === 'tecnico' && chamado.tecnicoId !== ator.id) {
    throw new SemPermissaoError('Este chamado está atribuído a outro técnico');
  }
  if (!regra.de.includes(chamado.status)) {
    throw new RegraVioladaError(`Não é possível ${acao.tipo} um chamado com status "${chamado.status}"`);
  }

  const status = regra.para;
  switch (acao.tipo) {
    case 'aprovar':
      return { chamado: { status, tecnicoId: acao.tecnicoId, aprovadoEm: agora } };
    case 'reatribuir':
      if (acao.tecnicoId === chamado.tecnicoId) throw new RegraVioladaError('O chamado já está com este técnico');
      return { chamado: { status, tecnicoId: acao.tecnicoId, motivo: '' } };
    case 'rejeitar':
      return {
        chamado: { status, motivo: acao.motivo || 'Não aprovado pelo gestor' },
        poste: { status: 'normal', problema: '' },
      };
    case 'cancelar':
      return {
        chamado: { status, motivo: acao.motivo || 'Cancelado pelo gestor' },
        poste: { status: 'normal', problema: '' },
      };
    case 'iniciar':
      return { chamado: { status, iniciadoEm: agora }, poste: { status: 'manutencao' } };
    case 'pausar':
      return { chamado: { status, motivo: acao.motivo || 'Aguardando peça ou insumo' } };
    case 'retomar':
      return { chamado: { status, motivo: '' } };
    case 'finalizar':
      if (!acao.diagnosticoRealizado || !acao.circuitoVerificado) {
        throw new RegraVioladaError('Conclua o checklist antes de finalizar');
      }
      return {
        chamado: { status, observacao: acao.observacao || 'Checklist concluído', finalizadoEm: agora },
        poste: { status: 'normal', problema: '', luminosidade: LUMINOSIDADE_APOS_REPARO },
      };
  }
}
