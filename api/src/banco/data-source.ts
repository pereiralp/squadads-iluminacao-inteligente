import { DataSource, type DataSourceOptions } from 'typeorm';
import { Poste } from '../modules/ativos/poste.entity.js';
import { Usuario } from '../modules/identidade/usuario.entity.js';
import { Chamado } from '../modules/manutencao/infra/chamado.entity.js';
import { Comentario } from '../modules/manutencao/infra/comentario.entity.js';
import { Foto } from '../modules/manutencao/infra/foto.entity.js';
import { HistoricoChamado } from '../modules/manutencao/infra/historico.entity.js';
import { EsquemaInicial1766448000000 } from './migrations/1766448000000-EsquemaInicial.js';
import { Gestao1766534400000 } from './migrations/1766534400000-Gestao.js';

export const opcoesBanco: DataSourceOptions = {
  type: 'postgres',
  url: process.env.DATABASE_URL ?? 'postgres://firefly:firefly@localhost:5432/firefly',
  entities: [Usuario, Poste, Chamado, HistoricoChamado, Comentario, Foto],
  // Toda mudança de tabela entra aqui como uma nova migration, nunca editando uma antiga.
  migrations: [EsquemaInicial1766448000000, Gestao1766534400000],
  migrationsRun: true,
  synchronize: false,
};

export const criarDataSource = () => new DataSource(opcoesBanco);
