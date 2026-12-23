import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SomentePerfil, UsuarioAtual } from '../../identidade/autenticacao.js';
import type { Ator } from '../../identidade/domain/ator.js';
import { ChamadosService } from '../application/chamados.service.js';
import { AbrirChamadoDto, AtribuirDto, FiltroChamadosDto, FinalizarDto, MotivoDto } from './chamados.dto.js';

@ApiTags('Chamados')
@ApiBearerAuth()
@Controller()
export class ChamadosController {
  constructor(private readonly chamados: ChamadosService) {}

  @Get('chamados')
  listar(@Query() filtros: FiltroChamadosDto, @UsuarioAtual() ator: Ator) {
    return this.chamados.listar(ator, filtros);
  }

  @Get('chamados/:id')
  buscar(@Param('id', ParseIntPipe) id: number, @UsuarioAtual() ator: Ator) {
    return this.chamados.buscar(id, ator);
  }

  @SomentePerfil('gestor')
  @Post('chamados')
  abrir(@Body() dados: AbrirChamadoDto, @UsuarioAtual() ator: Ator) {
    return this.chamados.abrirManual(dados, ator);
  }

  @SomentePerfil('gestor')
  @Post('postes/:id/simular-falha')
  simularFalha(@Param('id', ParseIntPipe) id: number, @UsuarioAtual() ator: Ator) {
    return this.chamados.simularFalha(id, ator);
  }

  // Quem pode executar cada ação abaixo é decidido pelo domínio (domain/chamado.ts).
  @Post('chamados/:id/aprovar')
  @HttpCode(200)
  aprovar(@Param('id', ParseIntPipe) id: number, @Body() dados: AtribuirDto, @UsuarioAtual() ator: Ator) {
    return this.chamados.executar(id, { tipo: 'aprovar', tecnicoId: dados.tecnicoId }, ator);
  }

  @Post('chamados/:id/reatribuir')
  @HttpCode(200)
  reatribuir(@Param('id', ParseIntPipe) id: number, @Body() dados: AtribuirDto, @UsuarioAtual() ator: Ator) {
    return this.chamados.executar(id, { tipo: 'reatribuir', tecnicoId: dados.tecnicoId }, ator);
  }

  @Post('chamados/:id/rejeitar')
  @HttpCode(200)
  rejeitar(@Param('id', ParseIntPipe) id: number, @Body() dados: MotivoDto, @UsuarioAtual() ator: Ator) {
    return this.chamados.executar(id, { tipo: 'rejeitar', motivo: dados?.motivo }, ator);
  }

  @Post('chamados/:id/cancelar')
  @HttpCode(200)
  cancelar(@Param('id', ParseIntPipe) id: number, @Body() dados: MotivoDto, @UsuarioAtual() ator: Ator) {
    return this.chamados.executar(id, { tipo: 'cancelar', motivo: dados?.motivo }, ator);
  }

  @Post('chamados/:id/iniciar')
  @HttpCode(200)
  iniciar(@Param('id', ParseIntPipe) id: number, @UsuarioAtual() ator: Ator) {
    return this.chamados.executar(id, { tipo: 'iniciar' }, ator);
  }

  @Post('chamados/:id/pausar')
  @HttpCode(200)
  pausar(@Param('id', ParseIntPipe) id: number, @Body() dados: MotivoDto, @UsuarioAtual() ator: Ator) {
    return this.chamados.executar(id, { tipo: 'pausar', motivo: dados?.motivo }, ator);
  }

  @Post('chamados/:id/retomar')
  @HttpCode(200)
  retomar(@Param('id', ParseIntPipe) id: number, @UsuarioAtual() ator: Ator) {
    return this.chamados.executar(id, { tipo: 'retomar' }, ator);
  }

  @Post('chamados/:id/finalizar')
  @HttpCode(200)
  finalizar(@Param('id', ParseIntPipe) id: number, @Body() dados: FinalizarDto, @UsuarioAtual() ator: Ator) {
    return this.chamados.executar(id, { tipo: 'finalizar', ...dados }, ator);
  }
}
