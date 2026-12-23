import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PRIORIDADES, STATUS_CHAMADO, type Prioridade, type StatusChamado } from '../domain/chamado.js';

export class FiltroChamadosDto {
  @ApiPropertyOptional({ enum: STATUS_CHAMADO })
  @IsOptional()
  @IsIn(STATUS_CHAMADO)
  status?: StatusChamado;

  @ApiPropertyOptional({ enum: PRIORIDADES })
  @IsOptional()
  @IsIn(PRIORIDADES)
  prioridade?: Prioridade;
}

export class AbrirChamadoDto {
  @ApiProperty({ example: 115 })
  @IsInt()
  posteId: number;

  @ApiProperty({ example: 'Manutenção preventiva solicitada' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  problema: string;

  @ApiProperty({ enum: PRIORIDADES, example: 'media' })
  @IsIn(PRIORIDADES)
  prioridade: Prioridade;
}

export class AtribuirDto {
  @ApiProperty({ example: 2 })
  @IsInt()
  tecnicoId: number;
}

export class MotivoDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  motivo?: string;
}

export class FinalizarDto {
  @ApiProperty()
  @IsBoolean()
  diagnosticoRealizado: boolean;

  @ApiProperty()
  @IsBoolean()
  circuitoVerificado: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  observacao?: string;
}
