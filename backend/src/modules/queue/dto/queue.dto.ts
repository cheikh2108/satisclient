import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const upperTrim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

// ── Configuration ─────────────────────────────────────────

export class CreateQueueServiceDto {
  @ApiProperty({ description: "ID de l'établissement" })
  @IsUUID()
  siteId: string;

  @ApiProperty({ example: 'Caisse' })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name: string;

  @ApiProperty({ example: 'A', description: 'Préfixe des tickets (1 à 3 lettres)' })
  @Transform(upperTrim)
  @Matches(/^[A-Z]{1,3}$/, { message: 'Le préfixe doit contenir 1 à 3 lettres (ex. A, CS)' })
  prefix: string;
}

export class UpdateQueueServiceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(upperTrim)
  @Matches(/^[A-Z]{1,3}$/, { message: 'Le préfixe doit contenir 1 à 3 lettres (ex. A, CS)' })
  prefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  sortOrder?: number;
}

export class CreateQueueCounterDto {
  @ApiProperty({ description: "ID de l'établissement" })
  @IsUUID()
  siteId: string;

  @ApiProperty({ example: 'Guichet 1' })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name: string;
}

export class UpdateQueueCounterDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

// ── Guichet ───────────────────────────────────────────────

export class CallNextDto {
  @ApiProperty({ description: 'Guichet qui appelle' })
  @IsUUID()
  counterId: string;

  @ApiPropertyOptional({
    description: 'Services traités par ce guichet (tous si absent)',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  serviceIds?: string[];
}

// ── Public ────────────────────────────────────────────────

export class TakeTicketDto {
  @ApiProperty({ description: 'Service choisi' })
  @IsUUID()
  serviceId: string;
}

export class QueueFeedbackDto {
  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  overallRating: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  comment?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  respondentName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsEmail()
  @MaxLength(160)
  respondentEmail?: string;

  @ApiPropertyOptional({ description: 'Le client souhaite être recontacté' })
  @IsOptional()
  @IsBoolean()
  needsResponse?: boolean;
}
