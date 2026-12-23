import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsIn, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { EmailNormalizado, Opcional, SemEspacosNasPontas } from '../../comum/validacao.js';
import type { Perfil } from './domain/ator.js';

const PERFIS: Perfil[] = ['gestor', 'tecnico'];
const SENHA_CURTA = { message: 'A senha precisa ter pelo menos 8 caracteres' };

export class LoginDto {
  @ApiProperty({ example: 'carlos@firefly.local' })
  @EmailNormalizado()
  @IsEmail({}, { message: 'Informe um e-mail válido' })
  email: string;

  @ApiProperty({ example: 'demo123' })
  @IsString()
  @MaxLength(200)
  senha: string;
}

export class TrocarSenhaDto {
  @ApiProperty()
  @IsString()
  @MaxLength(200)
  senhaAtual: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8, SENHA_CURTA)
  @MaxLength(200)
  novaSenha: string;
}

export class SenhaProvisoriaDto {
  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8, SENHA_CURTA)
  @MaxLength(200)
  senha: string;
}

export class CriarUsuarioDto extends SenhaProvisoriaDto {
  @ApiProperty({ example: 'Ana Lima' })
  @SemEspacosNasPontas()
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome' })
  @MaxLength(120)
  nome: string;

  @ApiProperty({ example: 'ana@firefly.local' })
  @EmailNormalizado()
  @IsEmail({}, { message: 'Informe um e-mail válido' })
  @MaxLength(200)
  email: string;

  @ApiProperty({ enum: PERFIS })
  @IsIn(PERFIS)
  perfil: Perfil;
}

export class EditarUsuarioDto {
  @ApiPropertyOptional()
  @SemEspacosNasPontas()
  @Opcional()
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome' })
  @MaxLength(120)
  nome?: string;

  @ApiPropertyOptional()
  @EmailNormalizado()
  @Opcional()
  @IsEmail({}, { message: 'Informe um e-mail válido' })
  @MaxLength(200)
  email?: string;

  @ApiPropertyOptional({ enum: PERFIS })
  @Opcional()
  @IsIn(PERFIS)
  perfil?: Perfil;

  @ApiPropertyOptional()
  @Opcional()
  @IsBoolean()
  ativo?: boolean;
}
