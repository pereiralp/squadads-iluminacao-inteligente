import {
  BadRequestException,
  Catch,
  ConflictException,
  ForbiddenException,
  type ArgumentsHost,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';
import { RegraVioladaError, SemPermissaoError } from './erros.js';

/** Traduz erros do domínio e do banco para HTTP, para que o domínio não precise conhecer HTTP. */
@Catch()
export class ErrosFilter extends BaseExceptionFilter {
  override catch(erro: unknown, host: ArgumentsHost) {
    super.catch(traduzir(erro), host);
  }
}

function traduzir(erro: unknown): unknown {
  if (erro instanceof RegraVioladaError) return new ConflictException(erro.message);
  if (erro instanceof SemPermissaoError) return new ForbiddenException(erro.message);
  if (erro instanceof QueryFailedError) {
    // Códigos do PostgreSQL: https://www.postgresql.org/docs/current/errcodes-appendix.html
    const { code } = erro.driverError as { code?: string };
    if (code === '23505') return new ConflictException('Já existe um registro com esses dados');
    if (code === '23503') return new ConflictException('Este registro está em uso');
    if (code === '22003') return new BadRequestException('Número fora do limite permitido');
  }
  return erro;
}
