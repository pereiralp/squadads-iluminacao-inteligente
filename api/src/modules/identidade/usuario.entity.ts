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

  /** select: false impede que o hash saia em qualquer consulta que não o peça explicitamente. */
  @Column({ name: 'senha_hash', type: 'text', select: false })
  senhaHash: string;

  @Column({ type: 'text' })
  perfil: Perfil;

  @Column({ type: 'boolean', default: true })
  ativo: boolean;

  /** A senha atual é provisória: a pessoa precisa criar a própria antes de usar o sistema. */
  @Column({ name: 'trocar_senha', type: 'boolean', default: false })
  trocarSenha: boolean;

  /** Aumenta quando a senha muda ou a conta é desativada, o que derruba as sessões antigas. */
  @Column({ name: 'sessao_versao', type: 'integer', default: 1, select: false })
  sessaoVersao: number;
}
