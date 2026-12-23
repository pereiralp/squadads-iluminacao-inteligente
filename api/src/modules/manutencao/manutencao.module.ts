import { Module } from '@nestjs/common';
import { ChamadosService } from './application/chamados.service.js';
import { ChamadosController } from './http/chamados.controller.js';

@Module({ controllers: [ChamadosController], providers: [ChamadosService] })
export class ManutencaoModule {}
