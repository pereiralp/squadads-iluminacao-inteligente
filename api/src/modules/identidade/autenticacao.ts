import {
  createParamDecorator,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Ator, Perfil } from './domain/ator.js';
import { Usuario } from './usuario.entity.js';

export interface DadosDoToken {
  sub: number;
  versao: number;
}

/** Libera a rota sem login. Sem isso, toda rota exige token. */
export const Publico = () => SetMetadata('publico', true);
/** Libera a rota para quem ainda está com a senha provisória. */
export const AceitaSenhaProvisoria = () => SetMetadata('aceitaSenhaProvisoria', true);
export const SomentePerfil = (perfil: Perfil) => SetMetadata('perfil', perfil);
export const UsuarioAtual = createParamDecorator(
  (_: unknown, contexto: ExecutionContext): Ator => contexto.switchToHttp().getRequest().usuario,
);

@Injectable()
export class AutenticacaoGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const marcacao = <T>(nome: string) =>
      this.reflector.getAllAndOverride<T | undefined>(nome, [contexto.getHandler(), contexto.getClass()]);
    if (marcacao<boolean>('publico')) return true;

    const requisicao = contexto.switchToHttp().getRequest();
    const usuario = await this.identificar(requisicao.headers.authorization);
    requisicao.usuario = { id: usuario.id, perfil: usuario.perfil } satisfies Ator;

    if (usuario.trocarSenha && !marcacao<boolean>('aceitaSenhaProvisoria')) {
      throw new ForbiddenException('Crie uma nova senha para continuar');
    }
    const exigido = marcacao<Perfil>('perfil');
    if (exigido && usuario.perfil !== exigido) throw new ForbiddenException(`Ação restrita ao perfil ${exigido}`);
    return true;
  }

  /** Consulta o banco a cada pedido: desativar alguém ou mudar seu perfil vale na hora. */
  private async identificar(autorizacao = ''): Promise<Usuario> {
    const [tipo, token] = autorizacao.split(' ');
    if (tipo !== 'Bearer' || !token) throw new UnauthorizedException('Faça login para continuar');
    const dados = await this.jwt.verifyAsync<DadosDoToken>(token).catch(() => null);
    const usuario =
      dados &&
      (await this.usuarios.findOne({
        where: { id: dados.sub, ativo: true },
        select: { id: true, perfil: true, trocarSenha: true, sessaoVersao: true },
      }));
    if (!usuario || usuario.sessaoVersao !== dados.versao) {
      throw new UnauthorizedException('Sessão encerrada. Entre novamente');
    }
    return usuario;
  }
}
