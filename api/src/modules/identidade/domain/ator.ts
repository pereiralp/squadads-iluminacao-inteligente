export type Perfil = 'gestor' | 'tecnico';

/** Quem está executando a ação. */
export interface Ator {
  id: number;
  perfil: Perfil;
}
