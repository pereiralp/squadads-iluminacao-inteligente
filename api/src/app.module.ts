import { Controller, Get, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { opcoesBanco } from './banco/data-source.js';
import { AtivosModule } from './modules/ativos/ativos.module.js';
import { Publico } from './modules/identidade/autenticacao.js';
import { IdentidadeModule } from './modules/identidade/identidade.module.js';
import { ManutencaoModule } from './modules/manutencao/manutencao.module.js';
import { RelatoriosModule } from './modules/relatorios/relatorios.module.js';

@Controller('saude')
class SaudeController {
  constructor(private readonly banco: DataSource) {}

  @Publico()
  @Get()
  async verificar() {
    await this.banco.query('SELECT 1');
    return { status: 'ok' };
  }
}

@Module({
  imports: [TypeOrmModule.forRoot(opcoesBanco), IdentidadeModule, AtivosModule, ManutencaoModule, RelatoriosModule],
  controllers: [SaudeController],
})
export class AppModule {}
