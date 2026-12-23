import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, In, Not, type EntityManager } from 'typeorm';
import { Poste } from '../../ativos/poste.entity.js';
import type { Ator } from '../../identidade/domain/ator.js';
import { Usuario } from '../../identidade/usuario.entity.js';
import {
  executarAcao,
  RegraVioladaError,
  STATUS_ENCERRADOS,
  type Acao,
  type Prioridade,
  type StatusChamado,
} from '../domain/chamado.js';
import { Chamado } from '../infra/chamado.entity.js';
import { HistoricoChamado } from '../infra/historico.entity.js';

@Injectable()
export class ChamadosService {
  constructor(private readonly banco: DataSource) {}

  listar(ator: Ator, filtros: { status?: StatusChamado; prioridade?: Prioridade }) {
    return this.banco.getRepository(Chamado).find({
      where: { ...filtros, ...this.visiveisPara(ator) },
      relations: { poste: true, tecnico: true },
      order: { id: 'DESC' },
    });
  }

  async buscar(id: number, ator: Ator) {
    const chamado = await this.banco.getRepository(Chamado).findOne({
      where: { id, ...this.visiveisPara(ator) },
      relations: { poste: true, tecnico: true },
    });
    if (!chamado) throw new NotFoundException(`Chamado ${id} não encontrado`);
    const historico = await this.banco.getRepository(HistoricoChamado).find({
      where: { chamadoId: id },
      relations: { usuario: true },
      order: { id: 'ASC' },
    });
    return { ...chamado, historico };
  }

  async abrirManual(dados: { posteId: number; problema: string; prioridade: Prioridade }, ator: Ator) {
    const id = await this.banco.transaction((tx) => this.abrir(tx, { ...dados, origem: 'manual' }, ator));
    return this.buscar(id, ator);
  }

  async simularFalha(posteId: number, ator: Ator) {
    const id = await this.banco.transaction((tx) =>
      this.abrir(
        tx,
        {
          posteId,
          problema: 'Falha detectada pelo sensor (simulada)',
          prioridade: 'alta',
          origem: 'sensor_simulado',
        },
        ator,
      ),
    );
    return this.buscar(id, ator);
  }

  async executar(id: number, acao: Acao, ator: Ator) {
    await this.banco.transaction(async (tx) => {
      // O bloqueio impede que duas pessoas mudem o mesmo chamado ao mesmo tempo.
      const chamado = await tx.findOne(Chamado, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!chamado) throw new NotFoundException(`Chamado ${id} não encontrado`);

      const mudanca = executarAcao(chamado, acao, ator, new Date());
      if (mudanca.chamado.tecnicoId !== undefined) await this.exigirTecnico(tx, mudanca.chamado.tecnicoId);

      await tx.update(Chamado, id, mudanca.chamado);
      if (mudanca.poste) await tx.update(Poste, chamado.posteId, mudanca.poste);
      await tx.insert(HistoricoChamado, {
        chamadoId: id,
        usuarioId: ator.id,
        acao: acao.tipo,
        status: mudanca.chamado.status,
      });
    });
    return this.buscar(id, ator);
  }

  private async abrir(
    tx: EntityManager,
    dados: { posteId: number; problema: string; prioridade: Prioridade; origem: Chamado['origem'] },
    ator: Ator,
  ): Promise<number> {
    const poste = await tx.findOne(Poste, { where: { id: dados.posteId }, lock: { mode: 'pessimistic_write' } });
    if (!poste) throw new NotFoundException(`Poste ${dados.posteId} não encontrado`);
    const jaAtivo = await tx.existsBy(Chamado, { posteId: poste.id, status: Not(In([...STATUS_ENCERRADOS])) });
    if (jaAtivo) throw new RegraVioladaError('Já existe chamado ativo para esse poste');

    const { id } = await tx.save(Chamado, { ...dados, status: 'aguardando' as const });
    await tx.update(
      Poste,
      poste.id,
      dados.origem === 'sensor_simulado'
        ? { status: 'falha', problema: dados.problema, luminosidade: 0 }
        : { status: 'atencao', problema: dados.problema },
    );
    await tx.insert(HistoricoChamado, { chamadoId: id, usuarioId: ator.id, acao: 'abrir', status: 'aguardando' });
    return id;
  }

  private async exigirTecnico(tx: EntityManager, id: number) {
    if (!(await tx.existsBy(Usuario, { id, perfil: 'tecnico' }))) {
      throw new BadRequestException(`Técnico ${id} não encontrado`);
    }
  }

  /** O técnico só enxerga os chamados atribuídos a ele. */
  private visiveisPara(ator: Ator) {
    return ator.perfil === 'tecnico' ? { tecnicoId: ator.id } : {};
  }
}
