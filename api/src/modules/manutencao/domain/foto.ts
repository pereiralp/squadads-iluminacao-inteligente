export const MOMENTOS_FOTO = ['antes', 'depois'] as const;
export type MomentoFoto = (typeof MOMENTOS_FOTO)[number];

export const TAMANHO_MAXIMO_FOTO = 5 * 1024 * 1024;
export const MAXIMO_FOTOS_POR_CHAMADO = 6;

/** Descobre o formato pelo conteúdo, porque nome e tipo informados pelo navegador podem mentir. */
export function identificarImagem(dados: Buffer): string | null {
  if (dados.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (dados.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (dados.toString('latin1', 0, 4) === 'RIFF' && dados.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
