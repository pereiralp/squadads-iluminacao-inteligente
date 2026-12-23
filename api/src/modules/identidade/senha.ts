import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derivar = promisify(scrypt) as (senha: string, sal: Buffer, tamanho: number) => Promise<Buffer>;

export async function gerarHash(senha: string): Promise<string> {
  const sal = randomBytes(16);
  return `${sal.toString('hex')}:${(await derivar(senha, sal, 64)).toString('hex')}`;
}

export async function conferirSenha(senha: string, hash: string): Promise<boolean> {
  const [sal = '', esperado = ''] = hash.split(':');
  const calculado = await derivar(senha, Buffer.from(sal, 'hex'), 64);
  const salvo = Buffer.from(esperado, 'hex');
  return salvo.length === calculado.length && timingSafeEqual(salvo, calculado);
}
