import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { RegraVioladaError } from '../../../comum/erros.js';
import type { Ator } from '../../identidade/domain/ator.js';
import { STATUS_ENCERRADOS } from '../domain/chamado.js';
import { identificarImagem, MAXIMO_FOTOS_POR_CHAMADO, type MomentoFoto } from '../domain/foto.js';
import { Chamado } from '../infra/chamado.entity.js';
import { Comentario } from '../infra/comentario.entity.js';
import { Foto } from '../infra/foto.entity.js';
import { HistoricoChamado } from '../infra/historico.entity.js';
import { ChamadosService } from './chamados.service.js';

const AUTOR = { relations: { usuario: true }, order: { id: 'ASC' } } as const;
const CAMPOS_AUTOR = { usuario: { id: true, nome: true } } as const;

/** Página do chamado: histórico, comentários e fotos. */
@Injectable()
export class AcompanhamentoService {
  constructor(
    private readonly banco: DataSource,
    private readonly chamados: ChamadosService,
  ) {}

  async detalhar(chamadoId: number, ator: Ator) {
    const chamado = await this.chamados.buscar(chamadoId, ator);
    const where = { chamadoId };
    const [historico, comentarios, fotos] = await Promise.all([
      this.banco.getRepository(HistoricoChamado).find({
        ...AUTOR,
        where,
        select: { id: true, acao: true, status: true, criadoEm: true, ...CAMPOS_AUTOR },
      }),
      this.banco.getRepository(Comentario).find({
        ...AUTOR,
        where,
        select: { id: true, texto: true, criadoEm: true, ...CAMPOS_AUTOR },
      }),
      this.banco.getRepository(Foto).find({
        ...AUTOR,
        where,
        select: { id: true, momento: true, criadoEm: true, ...CAMPOS_AUTOR },
      }),
    ]);
    return { ...chamado, historico, comentarios, fotos };
  }

  async comentar(chamadoId: number, texto: string, ator: Ator) {
    await this.chamados.buscar(chamadoId, ator);
    await this.banco.getRepository(Comentario).insert({ chamadoId, usuarioId: ator.id, texto });
    return this.detalhar(chamadoId, ator);
  }

  async anexarFoto(chamadoId: number, momento: MomentoFoto, dados: Buffer, ator: Ator) {
    const tipo = identificarImagem(dados);
    if (!tipo) throw new BadRequestException('Envie uma imagem JPG, PNG ou WebP');
    await this.banco.transaction(async (tx) => {
      const chamado = await tx.findOne(Chamado, {
        where: { id: chamadoId, tecnicoId: ator.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!chamado) throw new NotFoundException(`Chamado ${chamadoId} não encontrado`);
      if (STATUS_ENCERRADOS.includes(chamado.status)) {
        throw new RegraVioladaError('Este chamado já foi encerrado');
      }
      if ((await tx.countBy(Foto, { chamadoId })) >= MAXIMO_FOTOS_POR_CHAMADO) {
        throw new RegraVioladaError(`Cada chamado aceita até ${MAXIMO_FOTOS_POR_CHAMADO} fotos`);
      }
      await tx.insert(Foto, { chamadoId, usuarioId: ator.id, momento, tipo, dados });
    });
    return this.detalhar(chamadoId, ator);
  }

  async lerFoto(id: number, ator: Ator) {
    const foto = await this.banco
      .getRepository(Foto)
      .findOne({ where: { id }, select: { id: true, chamadoId: true, tipo: true, dados: true } });
    if (!foto) throw new NotFoundException('Foto não encontrada');
    await this.chamados.buscar(foto.chamadoId, ator); // só vê a foto quem pode ver o chamado
    return foto;
  }
}
