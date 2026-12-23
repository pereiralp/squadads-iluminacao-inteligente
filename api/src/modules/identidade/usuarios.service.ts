import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataSource, In, Not, type EntityManager } from 'typeorm';
import { RegraVioladaError } from '../../comum/erros.js';
import { STATUS_ENCERRADOS } from '../manutencao/domain/chamado.js';
import { Chamado } from '../manutencao/infra/chamado.entity.js';
import type { DadosDoToken } from './autenticacao.js';
import type { Ator } from './domain/ator.js';
import type { CriarUsuarioDto, EditarUsuarioDto } from './identidade.dto.js';
import { conferirSenha, gerarHash } from './senha.js';
import { Usuario } from './usuario.entity.js';

const NOVA_VERSAO = () => 'sessao_versao + 1';

@Injectable()
export class UsuariosService {
  constructor(
    private readonly banco: DataSource,
    private readonly jwt: JwtService,
  ) {}

  async entrar(email: string, senha: string) {
    const usuario = await this.comSenha({ email, ativo: true });
    if (!usuario || !(await conferirSenha(senha, usuario.senhaHash))) {
      throw new UnauthorizedException('E-mail ou senha incorretos');
    }
    return this.abrirSessao(usuario.id);
  }

  async trocarPropriaSenha(ator: Ator, senhaAtual: string, novaSenha: string) {
    const usuario = await this.comSenha({ id: ator.id });
    if (!usuario || !(await conferirSenha(senhaAtual, usuario.senhaHash))) {
      throw new BadRequestException('A senha atual está incorreta');
    }
    if (senhaAtual === novaSenha) throw new BadRequestException('A nova senha precisa ser diferente da atual');
    await this.gravarSenha(ator.id, novaSenha, { provisoria: false });
    return this.abrirSessao(ator.id);
  }

  listar() {
    return this.banco.getRepository(Usuario).find({ order: { nome: 'ASC' } });
  }

  async buscar(id: number) {
    const usuario = await this.banco.getRepository(Usuario).findOneBy({ id });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');
    return usuario;
  }

  async criar({ senha, ...dados }: CriarUsuarioDto) {
    await this.exigirEmailLivre(this.banco.manager, dados.email);
    const novo = { ...dados, senhaHash: await gerarHash(senha), trocarSenha: true };
    const { identifiers } = await this.banco.getRepository(Usuario).insert(novo);
    return this.buscar(identifiers[0]!.id);
  }

  async editar(id: number, dados: EditarUsuarioDto, ator: Ator) {
    await this.banco.transaction(async (tx) => {
      // Bloqueia os gestores para que dois deles não removam o acesso um do outro ao mesmo tempo.
      const lock = { mode: 'pessimistic_write' } as const;
      const gestores = await tx.find(Usuario, { where: { perfil: 'gestor', ativo: true }, order: { id: 'ASC' }, lock });
      const antes = await tx.findOne(Usuario, { where: { id }, lock });
      if (!antes) throw new NotFoundException('Usuário não encontrado');

      const depois = { ...antes, ...dados };
      const deixaDeSer = (perfil: Usuario['perfil']) =>
        antes.ativo && antes.perfil === perfil && !(depois.ativo && depois.perfil === perfil);

      if (deixaDeSer('gestor')) {
        if (id === ator.id) throw new RegraVioladaError('Você não pode remover o seu próprio acesso de gestor');
        if (gestores.length === 1) throw new RegraVioladaError('O sistema precisa de pelo menos um gestor ativo');
      }
      if (deixaDeSer('tecnico') && (await this.temChamadosAtivos(tx, id))) {
        throw new RegraVioladaError('Reatribua os chamados ativos deste técnico antes');
      }
      if (dados.email && dados.email !== antes.email) await this.exigirEmailLivre(tx, dados.email);

      const encerrarSessoes = antes.ativo && !depois.ativo && { sessaoVersao: NOVA_VERSAO };
      if (Object.keys(dados).length) await tx.update(Usuario, id, { ...dados, ...encerrarSessoes });
    });
    return this.buscar(id);
  }

  /** O gestor define uma senha, mas nunca lê a existente. A pessoa cria a própria no próximo acesso. */
  async definirSenhaProvisoria(id: number, senha: string, ator: Ator) {
    if (id === ator.id) throw new RegraVioladaError('Para mudar a sua senha, use Minha conta');
    await this.buscar(id);
    await this.gravarSenha(id, senha, { provisoria: true });
    return this.buscar(id);
  }

  private comSenha(where: Partial<Pick<Usuario, 'id' | 'email' | 'ativo'>>) {
    return this.banco.getRepository(Usuario).findOne({ where, select: { id: true, senhaHash: true } });
  }

  private async gravarSenha(id: number, senha: string, { provisoria }: { provisoria: boolean }) {
    await this.banco.getRepository(Usuario).update(id, {
      senhaHash: await gerarHash(senha),
      trocarSenha: provisoria,
      sessaoVersao: NOVA_VERSAO,
    });
  }

  private async abrirSessao(id: number) {
    const { sessaoVersao } = await this.banco
      .getRepository(Usuario)
      .findOneOrFail({ where: { id }, select: { id: true, sessaoVersao: true } });
    const dados: DadosDoToken = { sub: id, versao: sessaoVersao };
    return { token: await this.jwt.signAsync(dados), usuario: await this.buscar(id) };
  }

  private async exigirEmailLivre(tx: EntityManager, email: string) {
    if (await tx.existsBy(Usuario, { email })) throw new RegraVioladaError('Já existe um usuário com esse e-mail');
  }

  private temChamadosAtivos(tx: EntityManager, tecnicoId: number) {
    return tx.existsBy(Chamado, { tecnicoId, status: Not(In([...STATUS_ENCERRADOS])) });
  }
}
