import { randomBytes } from 'node:crypto';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AutenticacaoGuard } from './autenticacao.js';
import { ContaController, UsuariosController } from './identidade.controller.js';
import { Usuario } from './usuario.entity.js';
import { UsuariosService } from './usuarios.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Usuario]),
    JwtModule.register({
      // Sem JWT_SECRET, gera uma chave por execução: seguro, mas reiniciar a API encerra as sessões.
      secret: process.env.JWT_SECRET || randomBytes(32).toString('hex'),
      signOptions: { expiresIn: '8h' },
    }),
  ],
  controllers: [ContaController, UsuariosController],
  providers: [UsuariosService, { provide: APP_GUARD, useClass: AutenticacaoGuard }],
})
export class IdentidadeModule {}
