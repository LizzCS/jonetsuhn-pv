import { IsEmail, IsString, Matches, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { PickType } from '@nestjs/swagger';

import { CreateUserDto } from '../../user/dto/create-user.dto.js';

const normalizarEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

// POST /auth/codigo
export class CorreoDto {
  @Transform(normalizarEmail)
  @IsEmail({}, { message: 'El correo electrónico no es válido' })
  @MaxLength(254, { message: 'email admite máximo 254 caracteres' })
  email!: string;
}

// POST /auth/entrar
export class EntrarDto extends CorreoDto {
  // Acepta "123 456" o "123-456"
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/[\s-]/g, '') : value,
  )
  @IsString({ message: 'codigo debe ser texto' })
  @Matches(/^\d{6}$/, { message: 'El código tiene 6 dígitos' })
  codigo!: string;
}

// POST /auth/completar: datos de quien entra por primera vez
// (el correo sale de la cookie que dejó /auth/entrar, no del body)
export class CompletarDto extends PickType(CreateUserDto, [
  'nombre',
  'apellido',
  'telefono',
] as const) {}
