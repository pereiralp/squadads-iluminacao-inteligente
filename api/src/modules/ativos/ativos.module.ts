import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Poste } from './poste.entity.js';
import { PostesController } from './postes.controller.js';

@Module({ imports: [TypeOrmModule.forFeature([Poste])], controllers: [PostesController] })
export class AtivosModule {}
