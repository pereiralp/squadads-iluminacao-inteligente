import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Usuario } from '../../identidade/usuario.entity.js';
import type { MomentoFoto } from '../domain/foto.js';
import { Chamado } from './chamado.entity.js';

@Entity('fotos')
export class Foto {
  @PrimaryGeneratedColumn()
  id: number;

  @Index('fotos_por_chamado')
  @Column({ name: 'chamado_id', type: 'integer' })
  chamadoId: number;

  @ManyToOne(() => Chamado, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chamado_id', foreignKeyConstraintName: 'fotos_chamado_fk' })
  chamado?: Chamado;

  @Column({ name: 'usuario_id', type: 'integer' })
  usuarioId: number;

  @ManyToOne(() => Usuario, { nullable: false })
  @JoinColumn({ name: 'usuario_id', foreignKeyConstraintName: 'fotos_usuario_fk' })
  usuario?: Usuario;

  @Column({ type: 'text' })
  momento: MomentoFoto;

  @Column({ type: 'text' })
  tipo: string;

  /** select: false para as listagens não carregarem as imagens inteiras. */
  @Column({ type: 'bytea', select: false })
  dados: Buffer;

  @CreateDateColumn({ name: 'criado_em', type: 'timestamptz' })
  criadoEm: Date;
}
