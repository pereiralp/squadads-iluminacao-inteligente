import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { SemEspacosNasPontas } from '../../../comum/validacao.js';
import { SomentePerfil, UsuarioAtual } from '../../identidade/autenticacao.js';
import type { Ator } from '../../identidade/domain/ator.js';
import { AcompanhamentoService } from '../application/acompanhamento.service.js';
import { MOMENTOS_FOTO, TAMANHO_MAXIMO_FOTO, type MomentoFoto } from '../domain/foto.js';

class ComentarDto {
  @ApiProperty()
  @SemEspacosNasPontas()
  @IsString()
  @IsNotEmpty({ message: 'Escreva o comentário' })
  @MaxLength(1000)
  texto: string;
}

class FotoDto {
  @ApiProperty({ enum: MOMENTOS_FOTO })
  @IsIn(MOMENTOS_FOTO)
  momento: MomentoFoto;

  @ApiProperty({ type: 'string', format: 'binary' })
  arquivo?: unknown;
}

@ApiTags('Página do chamado')
@ApiBearerAuth()
@Controller()
export class AcompanhamentoController {
  constructor(private readonly acompanhamento: AcompanhamentoService) {}

  @Get('chamados/:id')
  detalhar(@Param('id', ParseIntPipe) id: number, @UsuarioAtual() ator: Ator) {
    return this.acompanhamento.detalhar(id, ator);
  }

  @Post('chamados/:id/comentarios')
  comentar(@Param('id', ParseIntPipe) id: number, @Body() { texto }: ComentarDto, @UsuarioAtual() ator: Ator) {
    return this.acompanhamento.comentar(id, texto, ator);
  }

  @SomentePerfil('tecnico')
  @Post('chamados/:id/fotos')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('arquivo', { limits: { fileSize: TAMANHO_MAXIMO_FOTO, files: 1 } }))
  anexarFoto(
    @Param('id', ParseIntPipe) id: number,
    @Body() { momento }: FotoDto,
    @UploadedFile() arquivo: { buffer: Buffer } | undefined,
    @UsuarioAtual() ator: Ator,
  ) {
    if (!arquivo) throw new BadRequestException('Escolha uma foto');
    return this.acompanhamento.anexarFoto(id, momento, arquivo.buffer, ator);
  }

  @Get('fotos/:id')
  async foto(@Param('id', ParseIntPipe) id: number, @UsuarioAtual() ator: Ator) {
    const { dados, tipo } = await this.acompanhamento.lerFoto(id, ator);
    return new StreamableFile(dados, { type: tipo });
  }
}
