import { BadRequestException, Controller, Get, Module, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsISO8601, Matches } from 'class-validator';
import { SomentePerfil } from '../identidade/autenticacao.js';
import { RelatoriosService } from './relatorios.service.js';

const DATA = [/^\d{4}-\d{2}-\d{2}$/, { message: 'Use datas no formato AAAA-MM-DD' }] as const;

class PeriodoDto {
  @ApiProperty({ example: '2026-12-01' })
  @Matches(...DATA)
  @IsISO8601({ strict: true }, { message: 'A data inicial não existe' })
  inicio: string;

  @ApiProperty({ example: '2026-12-31' })
  @Matches(...DATA)
  @IsISO8601({ strict: true }, { message: 'A data final não existe' })
  fim: string;
}

@ApiTags('Relatórios')
@ApiBearerAuth()
@SomentePerfil('gestor')
@Controller('relatorios')
export class RelatoriosController {
  constructor(private readonly relatorios: RelatoriosService) {}

  @Get()
  gerar(@Query() { inicio, fim }: PeriodoDto) {
    if (inicio > fim) throw new BadRequestException('A data inicial deve vir antes da final');
    return this.relatorios.gerar(inicio, fim);
  }
}

@Module({ controllers: [RelatoriosController], providers: [RelatoriosService] })
export class RelatoriosModule {}
