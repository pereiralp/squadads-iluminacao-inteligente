import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AceitaSenhaProvisoria, Publico, SomentePerfil, UsuarioAtual } from './autenticacao.js';
import type { Ator } from './domain/ator.js';
import { CriarUsuarioDto, EditarUsuarioDto, LoginDto, SenhaProvisoriaDto, TrocarSenhaDto } from './identidade.dto.js';
import { UsuariosService } from './usuarios.service.js';

@ApiTags('Minha conta')
@ApiBearerAuth()
@Controller('auth')
export class ContaController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Publico()
  @Post('login')
  @HttpCode(200)
  login(@Body() { email, senha }: LoginDto) {
    return this.usuarios.entrar(email, senha);
  }

  @AceitaSenhaProvisoria()
  @Get('eu')
  eu(@UsuarioAtual() ator: Ator) {
    return this.usuarios.buscar(ator.id);
  }

  @AceitaSenhaProvisoria()
  @Post('senha')
  @HttpCode(200)
  trocarSenha(@Body() { senhaAtual, novaSenha }: TrocarSenhaDto, @UsuarioAtual() ator: Ator) {
    return this.usuarios.trocarPropriaSenha(ator, senhaAtual, novaSenha);
  }
}

@ApiTags('Usuários')
@ApiBearerAuth()
@SomentePerfil('gestor')
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get()
  listar() {
    return this.usuarios.listar();
  }

  @Post()
  criar(@Body() dados: CriarUsuarioDto) {
    return this.usuarios.criar(dados);
  }

  @Patch(':id')
  editar(@Param('id', ParseIntPipe) id: number, @Body() dados: EditarUsuarioDto, @UsuarioAtual() ator: Ator) {
    return this.usuarios.editar(id, dados, ator);
  }

  @Post(':id/senha')
  @HttpCode(200)
  definirSenha(@Param('id', ParseIntPipe) id: number, @Body() { senha }: SenhaProvisoriaDto, @UsuarioAtual() ator: Ator) {
    return this.usuarios.definirSenhaProvisoria(id, senha, ator);
  }
}
