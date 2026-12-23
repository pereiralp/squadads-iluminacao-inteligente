import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Usuario } from '../../identidade/usuario.entity.js';
import type { StatusChamado } from '../domain/chamado.js';
import { Chamado } from './chamado.entity.js';

@Entity('historico_chamados')
export class HistoricoChamado {
  @PrimaryGeneratedColumn()
  id: number;

  @Index('historico_por_chamado')
  @Column({ name: 'chamado_id', type: 'integer' })
  chamadoId: number;

  @ManyToOne(() => Chamado, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chamado_id', foreignKeyConstraintName: 'historico_chamado_fk' })
  chamado?: Chamado;

  @Column({ name: 'usuario_id', type: 'integer' })
  usuarioId: number;

  @ManyToOne(() => Usuario, { nullable: false })
  @JoinColumn({ name: 'usuario_id', foreignKeyConstraintName: 'historico_usuario_fk' })
  usuario?: Usuario;

  @Column({ type: 'text' })
  acao: string;

  @Column({ type: 'text' })
  status: StatusChamado;

  @CreateDateColumn({ name: 'criado_em', type: 'timestamptz' })
  criadoEm: Date;
}
