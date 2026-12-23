import { Body, Controller, Get, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { IsEmail, IsString, MaxLength } from 'class-validator';
import { Repository } from 'typeorm';
import { Publico, SomentePerfil, UsuarioAtual } from './autenticacao.js';
import type { Ator } from './domain/ator.js';
import { conferirSenha } from './senha.js';
import { Usuario } from './usuario.entity.js';

class LoginDto {
  @ApiProperty({ example: 'carlos@firefly.local' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'demo123' })
  @IsString()
  @MaxLength(200)
  senha: string;
}

@ApiTags('Identidade')
@ApiBearerAuth()
@Controller()
export class IdentidadeController {
  constructor(
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
    private readonly jwt: JwtService,
  ) {}

  @Publico()
  @Post('auth/login')
  @HttpCode(200)
  async login(@Body() { email, senha }: LoginDto) {
    const usuario = await this.usuarios.findOne({
      where: { email: email.toLowerCase() },
      select: { id: true, nome: true, email: true, perfil: true, senhaHash: true },
    });
    if (!usuario || !(await conferirSenha(senha, usuario.senhaHash))) {
      throw new UnauthorizedException('E-mail ou senha incorretos');
    }
    const { senhaHash: _, ...dados } = usuario;
    return { token: await this.jwt.signAsync({ sub: usuario.id, perfil: usuario.perfil }), usuario: dados };
  }

  @Get('auth/eu')
  async eu(@UsuarioAtual() ator: Ator) {
    const usuario = await this.usuarios.findOneBy({ id: ator.id });
    if (!usuario) throw new UnauthorizedException('Usuário não existe mais');
    return usuario;
  }

  @SomentePerfil('gestor')
  @Get('tecnicos')
  tecnicos() {
    return this.usuarios.find({ where: { perfil: 'tecnico' }, order: { nome: 'ASC' } });
  }
}
