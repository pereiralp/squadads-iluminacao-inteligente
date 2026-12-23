import type { MigrationInterface, QueryRunner } from 'typeorm';

export class EsquemaInicial1766448000000 implements MigrationInterface {
  name = 'EsquemaInicial1766448000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE usuarios (
        id SERIAL PRIMARY KEY,
        nome text NOT NULL,
        email text NOT NULL UNIQUE,
        senha_hash text NOT NULL,
        perfil text NOT NULL CHECK (perfil IN ('gestor', 'tecnico'))
      )`);
    await q.query(`
      CREATE TABLE postes (
        id integer PRIMARY KEY,
        endereco text NOT NULL,
        latitude double precision NOT NULL,
        longitude double precision NOT NULL,
        status text NOT NULL DEFAULT 'normal'
          CHECK (status IN ('normal', 'atencao', 'falha', 'manutencao', 'offline')),
        problema text NOT NULL DEFAULT '',
        luminosidade integer NOT NULL DEFAULT 100 CHECK (luminosidade BETWEEN 0 AND 100)
      )`);
    await q.query(`
      CREATE TABLE chamados (
        id SERIAL PRIMARY KEY,
        poste_id integer NOT NULL CONSTRAINT chamados_poste_fk REFERENCES postes (id),
        tecnico_id integer CONSTRAINT chamados_tecnico_fk REFERENCES usuarios (id),
        status text NOT NULL DEFAULT 'aguardando' CHECK (status IN
          ('aguardando', 'aprovado', 'em_atendimento', 'pendente_peca', 'resolvido', 'rejeitado', 'cancelado')),
        prioridade text NOT NULL CHECK (prioridade IN ('critica', 'alta', 'media', 'baixa')),
        problema text NOT NULL,
        origem text NOT NULL CHECK (origem IN ('manual', 'sensor_simulado')),
        motivo text NOT NULL DEFAULT '',
        observacao text NOT NULL DEFAULT '',
        criado_em timestamptz NOT NULL DEFAULT now(),
        aprovado_em timestamptz,
        iniciado_em timestamptz,
        finalizado_em timestamptz
      )`);
    await q.query(`
      CREATE UNIQUE INDEX chamado_ativo_por_poste ON chamados (poste_id)
      WHERE status NOT IN ('resolvido', 'rejeitado', 'cancelado')`);
    await q.query(`
      CREATE TABLE historico_chamados (
        id SERIAL PRIMARY KEY,
        chamado_id integer NOT NULL CONSTRAINT historico_chamado_fk REFERENCES chamados (id) ON DELETE CASCADE,
        usuario_id integer NOT NULL CONSTRAINT historico_usuario_fk REFERENCES usuarios (id),
        acao text NOT NULL,
        status text NOT NULL,
        criado_em timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX historico_por_chamado ON historico_chamados (chamado_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE historico_chamados, chamados, postes, usuarios`);
  }
}
