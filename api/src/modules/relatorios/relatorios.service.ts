import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

/** Dia no horário de Viçosa, para um chamado das 22h não cair no dia seguinte (o banco guarda em UTC). */
const dia = (coluna: string) => `(${coluna} AT TIME ZONE 'America/Sao_Paulo')::date`;
const horasEntre = (inicio: string, fim: string) =>
  `round((avg(extract(epoch FROM ${fim} - ${inicio})) / 3600)::numeric, 1)::float8`;

@Injectable()
export class RelatoriosService {
  constructor(private readonly banco: DataSource) {}

  /** "Abertos" e postes contam pela data de abertura; "resolvidos" e tempos, pela data de conclusão. */
  async gerar(inicio: string, fim: string) {
    const periodo = [inicio, fim];
    const [[resumo], porStatus, porTecnico, postes] = await Promise.all([
      this.banco.query(
        `SELECT
           count(*) FILTER (WHERE ${dia('criado_em')} BETWEEN $1 AND $2)::int AS abertos,
           count(*) FILTER (WHERE ${dia('finalizado_em')} BETWEEN $1 AND $2)::int AS resolvidos,
           (SELECT ${horasEntre('criado_em', 'finalizado_em')} FROM chamados
             WHERE ${dia('finalizado_em')} BETWEEN $1 AND $2) AS "horasReparo",
           (SELECT ${horasEntre('criado_em', 'aprovado_em')} FROM chamados
             WHERE ${dia('aprovado_em')} BETWEEN $1 AND $2) AS "horasAprovacao"
         FROM chamados`,
        periodo,
      ),
      this.banco.query(
        `SELECT status, count(*)::int AS total FROM chamados
         WHERE ${dia('criado_em')} BETWEEN $1 AND $2
         GROUP BY status ORDER BY total DESC, status`,
        periodo,
      ),
      this.banco.query(
        `SELECT u.nome, count(*)::int AS resolvidos, ${horasEntre('c.iniciado_em', 'c.finalizado_em')} AS "horasAtendimento"
         FROM chamados c JOIN usuarios u ON u.id = c.tecnico_id
         WHERE ${dia('c.finalizado_em')} BETWEEN $1 AND $2
         GROUP BY u.id ORDER BY resolvidos DESC, u.nome`,
        periodo,
      ),
      this.banco.query(
        `SELECT p.id, p.endereco, count(*)::int AS chamados
         FROM chamados c JOIN postes p ON p.id = c.poste_id
         WHERE ${dia('c.criado_em')} BETWEEN $1 AND $2 AND c.status NOT IN ('rejeitado', 'cancelado')
         GROUP BY p.id ORDER BY chamados DESC, p.id LIMIT 10`,
        periodo,
      ),
    ]);
    return { inicio, fim, ...resumo, porStatus, porTecnico, postes };
  }
}
