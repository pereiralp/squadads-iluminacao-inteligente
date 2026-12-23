import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Contas gerenciadas pelo gestor, comentários e fotos nos chamados. */
export class Gestao1766534400000 implements MigrationInterface {
  name = 'Gestao1766534400000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      ALTER TABLE usuarios
        ADD COLUMN ativo boolean NOT NULL DEFAULT true,
        ADD COLUMN trocar_senha boolean NOT NULL DEFAULT false,
        ADD COLUMN sessao_versao integer NOT NULL DEFAULT 1`);
    await q.query(`
      CREATE TABLE comentarios (
        id SERIAL PRIMARY KEY,
        chamado_id integer NOT NULL CONSTRAINT comentarios_chamado_fk REFERENCES chamados (id) ON DELETE CASCADE,
        usuario_id integer NOT NULL CONSTRAINT comentarios_usuario_fk REFERENCES usuarios (id),
        texto text NOT NULL,
        criado_em timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX comentarios_por_chamado ON comentarios (chamado_id)`);
    await q.query(`
      CREATE TABLE fotos (
        id SERIAL PRIMARY KEY,
        chamado_id integer NOT NULL CONSTRAINT fotos_chamado_fk REFERENCES chamados (id) ON DELETE CASCADE,
        usuario_id integer NOT NULL CONSTRAINT fotos_usuario_fk REFERENCES usuarios (id),
        momento text NOT NULL CHECK (momento IN ('antes', 'depois')),
        tipo text NOT NULL,
        dados bytea NOT NULL,
        criado_em timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX fotos_por_chamado ON fotos (chamado_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE fotos, comentarios`);
    await q.query(`ALTER TABLE usuarios DROP COLUMN ativo, DROP COLUMN trocar_senha, DROP COLUMN sessao_versao`);
  }
}
