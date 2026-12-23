import { Transform } from 'class-transformer';
import { ValidateIf } from 'class-validator';

/** Campo que pode faltar, mas não pode ser nulo. */
export const Opcional = () => ValidateIf((_, valor) => valor !== undefined);

const seTexto = (mudar: (texto: string) => string) =>
  Transform(({ value }) => (typeof value === 'string' ? mudar(value) : value));
export const SemEspacosNasPontas = () => seTexto((texto) => texto.trim());
export const EmailNormalizado = () => seTexto((texto) => texto.trim().toLowerCase());
