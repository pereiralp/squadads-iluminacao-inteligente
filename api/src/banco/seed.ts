import type { DataSource } from 'typeorm';
import { Poste } from '../modules/ativos/poste.entity.js';
import { gerarHash } from '../modules/identidade/senha.js';
import { Usuario } from '../modules/identidade/usuario.entity.js';
import { Chamado } from '../modules/manutencao/infra/chamado.entity.js';

const USUARIOS = [
  { nome: 'Carlos Mendes', email: 'carlos@firefly.local', perfil: 'gestor' },
  { nome: 'Rafael Souza', email: 'rafael@firefly.local', perfil: 'tecnico' },
  { nome: 'Equipe de campo', email: 'equipe@firefly.local', perfil: 'tecnico' },
] as const;

// Posições aproximadas e situações fictícias, as mesmas do protótipo original.
const POSTES = [
  { id: 184, endereco: 'Avenida Peter Henry Rolfs', latitude: -20.7549, longitude: -42.879, status: 'falha', problema: 'Intensidade baixa', luminosidade: 15 },
  { id: 278, endereco: 'Rua dos Passos', latitude: -20.7568, longitude: -42.88, status: 'falha', problema: 'Lâmpada queimada', luminosidade: 0 },
  { id: 52, endereco: 'Praça Silviano Brandão', latitude: -20.7536278, longitude: -42.8814159, status: 'atencao', problema: 'Manutenção preventiva', luminosidade: 75 },
  { id: 102, endereco: 'Rua Gomes Barbosa', latitude: -20.7561, longitude: -42.8777, status: 'falha', problema: 'Falha intermitente', luminosidade: 20 },
  { id: 391, endereco: 'Rua Arthur Bernardes', latitude: -20.7545, longitude: -42.8825, status: 'falha', problema: 'Lâmpada piscando', luminosidade: 35 },
  { id: 115, endereco: 'Rua dos Estudantes', latitude: -20.7555, longitude: -42.8759, status: 'normal', problema: '', luminosidade: 95 },
  { id: 207, endereco: 'Avenida Santa Rita', latitude: -20.7581, longitude: -42.8792, status: 'normal', problema: '', luminosidade: 90 },
  { id: 310, endereco: 'Avenida Bueno Brandão', latitude: -20.7511, longitude: -42.8818, status: 'normal', problema: '', luminosidade: 92 },
  { id: 404, endereco: 'Rua Padre Serafim', latitude: -20.7526, longitude: -42.8778, status: 'normal', problema: '', luminosidade: 97 },
] as const;

/** Cria os dados de demonstração apenas quando o banco está vazio. */
export async function popularBanco(banco: DataSource): Promise<void> {
  if (await banco.getRepository(Usuario).count()) return;

  const senhaHash = await gerarHash(process.env.SENHA_DEMO || 'demo123');
  await banco.transaction(async (tx) => {
    await tx.insert(Usuario, USUARIOS.map((usuario) => ({ ...usuario, senhaHash })));
    await tx.insert(Poste, [...POSTES]);
    await tx.insert(
      Chamado,
      POSTES.filter((poste) => poste.status !== 'normal').map((poste) => ({
        posteId: poste.id,
        problema: poste.problema,
        prioridade: /queimada|intensidade/i.test(poste.problema) ? ('alta' as const) : ('media' as const),
        origem: 'sensor_simulado' as const,
      })),
    );
  });
}
