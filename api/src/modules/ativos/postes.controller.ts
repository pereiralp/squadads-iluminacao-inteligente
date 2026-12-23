import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { IsInt, IsNotEmpty, IsNumber, IsString, Max, MaxLength, Min } from 'class-validator';
import { Repository } from 'typeorm';
import { Opcional, SemEspacosNasPontas } from '../../comum/validacao.js';
import { SomentePerfil } from '../identidade/autenticacao.js';
import { Poste } from './poste.entity.js';

class EditarPosteDto {
  @ApiPropertyOptional({ example: 'Praça do Rosário' })
  @SemEspacosNasPontas()
  @Opcional()
  @IsString()
  @IsNotEmpty({ message: 'Informe o endereço' })
  @MaxLength(200)
  endereco?: string;

  @ApiPropertyOptional({ example: -20.7546 })
  @Opcional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ApiPropertyOptional({ example: -42.8825 })
  @Opcional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;
}

class CriarPosteDto {
  @ApiProperty({ example: 501, description: 'Número de identificação do poste em campo' })
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  id: number;

  @ApiProperty({ example: 'Praça do Rosário' })
  @SemEspacosNasPontas()
  @IsString()
  @IsNotEmpty({ message: 'Informe o endereço' })
  @MaxLength(200)
  endereco: string;

  @ApiProperty({ example: -20.7546 })
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude: number;

  @ApiProperty({ example: -42.8825 })
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude: number;
}

@ApiTags('Postes')
@ApiBearerAuth()
@Controller('postes')
export class PostesController {
  constructor(@InjectRepository(Poste) private readonly postes: Repository<Poste>) {}

  @Get()
  listar() {
    return this.postes.find({ order: { id: 'ASC' } });
  }

  @Get(':id')
  async buscar(@Param('id', ParseIntPipe) id: number) {
    const poste = await this.postes.findOneBy({ id });
    if (!poste) throw new NotFoundException(`Poste ${id} não encontrado`);
    return poste;
  }

  @SomentePerfil('gestor')
  @Post()
  async criar(@Body() dados: CriarPosteDto) {
    if (await this.postes.existsBy({ id: dados.id })) throw new ConflictException(`O poste ${dados.id} já existe`);
    await this.postes.insert(dados);
    return this.buscar(dados.id);
  }

  @SomentePerfil('gestor')
  @Patch(':id')
  async editar(@Param('id', ParseIntPipe) id: number, @Body() dados: EditarPosteDto) {
    await this.buscar(id);
    if (Object.keys(dados).length) await this.postes.update(id, dados);
    return this.buscar(id);
  }

  /** Só exclui postes sem chamados (a chave estrangeira impede), para não perder histórico. */
  @SomentePerfil('gestor')
  @Delete(':id')
  async excluir(@Param('id', ParseIntPipe) id: number) {
    const poste = await this.buscar(id);
    await this.postes.delete(id);
    return poste;
  }
}
