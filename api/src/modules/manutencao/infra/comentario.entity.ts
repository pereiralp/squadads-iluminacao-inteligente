import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Usuario } from '../../identidade/usuario.entity.js';
import { Chamado } from './chamado.entity.js';

@Entity('comentarios')
export class Comentario {
  @PrimaryGeneratedColumn()
  id: number;

  @Index('comentarios_por_chamado')
  @Column({ name: 'chamado_id', type: 'integer' })
  chamadoId: number;

  @ManyToOne(() => Chamado, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chamado_id', foreignKeyConstraintName: 'comentarios_chamado_fk' })
  chamado?: Chamado;

  @Column({ name: 'usuario_id', type: 'integer' })
  usuarioId: number;

  @ManyToOne(() => Usuario, { nullable: false })
  @JoinColumn({ name: 'usuario_id', foreignKeyConstraintName: 'comentarios_usuario_fk' })
  usuario?: Usuario;

  @Column({ type: 'text' })
  texto: string;

  @CreateDateColumn({ name: 'criado_em', type: 'timestamptz' })
  criadoEm: Date;
}
