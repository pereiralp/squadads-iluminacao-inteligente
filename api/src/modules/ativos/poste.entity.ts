import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { StatusPoste } from './domain/status-poste.js';

@Entity('postes')
export class Poste {
  /** Número de identificação do poste em campo, não gerado pelo banco. */
  @PrimaryColumn({ type: 'integer' })
  id: number;

  @Column({ type: 'text' })
  endereco: string;

  @Column({ type: 'double precision' })
  latitude: number;

  @Column({ type: 'double precision' })
  longitude: number;

  @Column({ type: 'text', default: 'normal' })
  status: StatusPoste;

  @Column({ type: 'text', default: '' })
  problema: string;

  @Column({ type: 'integer', default: 100 })
  luminosidade: number;
}
