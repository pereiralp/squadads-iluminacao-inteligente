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
import type { Ator, Perfil } from './domain/ator.js';

/** Libera a rota sem login. Sem isso, toda rota exige token. */
export const Publico = () => SetMetadata('publico', true);
export const SomentePerfil = (perfil: Perfil) => SetMetadata('perfil', perfil);
export const UsuarioAtual = createParamDecorator(
  (_: unknown, contexto: ExecutionContext): Ator => contexto.switchToHttp().getRequest().usuario,
);

@Injectable()
export class AutenticacaoGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const alvos = [contexto.getHandler(), contexto.getClass()];
    if (this.reflector.getAllAndOverride<boolean>('publico', alvos)) return true;

    const requisicao = contexto.switchToHttp().getRequest();
    const [tipo, token] = (requisicao.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) throw new UnauthorizedException('Faça login para continuar');
    try {
      const dados = await this.jwt.verifyAsync<{ sub: number; perfil: Perfil }>(token);
      requisicao.usuario = { id: dados.sub, perfil: dados.perfil } satisfies Ator;
    } catch {
      throw new UnauthorizedException('Sessão inválida ou expirada');
    }

    const exigido = this.reflector.getAllAndOverride<Perfil>('perfil', alvos);
    if (exigido && requisicao.usuario.perfil !== exigido) {
      throw new ForbiddenException(`Ação restrita ao perfil ${exigido}`);
    }
    return true;
  }
}
