import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { Perfil } from './domain/ator.js';

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  nome: string;

  @Column({ type: 'text', unique: true })
  email: string;

  @Column({ name: 'senha_hash', type: 'text', select: false })
  senhaHash: string;

  @Column({ type: 'text' })
  perfil: Perfil;
}
