import { Catch, ConflictException, ForbiddenException, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { RegraVioladaError, SemPermissaoError } from '../modules/manutencao/domain/chamado.js';

/** Traduz erros do domínio para HTTP, para que o domínio não precise conhecer HTTP. */
@Catch()
export class ErrosFilter extends BaseExceptionFilter {
  override catch(erro: unknown, host: ArgumentsHost) {
    if (erro instanceof RegraVioladaError) return super.catch(new ConflictException(erro.message), host);
    if (erro instanceof SemPermissaoError) return super.catch(new ForbiddenException(erro.message), host);
    return super.catch(erro, host);
  }
}
