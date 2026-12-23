import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Poste } from '../../ativos/poste.entity.js';
import { Usuario } from '../../identidade/usuario.entity.js';
import type { Prioridade, StatusChamado } from '../domain/chamado.js';

@Entity('chamados')
// Garante no banco que um poste nunca tenha dois chamados ativos, mesmo com pedidos simultâneos.
@Index('chamado_ativo_por_poste', ['posteId'], {
  unique: true,
  where: `status NOT IN ('resolvido', 'rejeitado', 'cancelado')`,
})
export class Chamado {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'poste_id', type: 'integer' })
  posteId: number;

  @ManyToOne(() => Poste, { nullable: false })
  @JoinColumn({ name: 'poste_id', foreignKeyConstraintName: 'chamados_poste_fk' })
  poste?: Poste;

  @Column({ name: 'tecnico_id', type: 'integer', nullable: true })
  tecnicoId: number | null;

  @ManyToOne(() => Usuario, { nullable: true })
  @JoinColumn({ name: 'tecnico_id', foreignKeyConstraintName: 'chamados_tecnico_fk' })
  tecnico?: Usuario | null;

  @Column({ type: 'text', default: 'aguardando' })
  status: StatusChamado;

  @Column({ type: 'text' })
  prioridade: Prioridade;

  @Column({ type: 'text' })
  problema: string;

  @Column({ type: 'text' })
  origem: 'manual' | 'sensor_simulado';

  @Column({ type: 'text', default: '' })
  motivo: string;

  @Column({ type: 'text', default: '' })
  observacao: string;

  @CreateDateColumn({ name: 'criado_em', type: 'timestamptz' })
  criadoEm: Date;

  @Column({ name: 'aprovado_em', type: 'timestamptz', nullable: true })
  aprovadoEm: Date | null;

  @Column({ name: 'iniciado_em', type: 'timestamptz', nullable: true })
  iniciadoEm: Date | null;

  @Column({ name: 'finalizado_em', type: 'timestamptz', nullable: true })
  finalizadoEm: Date | null;
}
