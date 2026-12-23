import { Module } from '@nestjs/common';
import { AcompanhamentoService } from './application/acompanhamento.service.js';
import { ChamadosService } from './application/chamados.service.js';
import { AcompanhamentoController } from './http/acompanhamento.controller.js';
import { ChamadosController } from './http/chamados.controller.js';

@Module({
  controllers: [ChamadosController, AcompanhamentoController],
  providers: [ChamadosService, AcompanhamentoService],
})
export class ManutencaoModule {}
