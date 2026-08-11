import { VisitOutcome } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CompleteVisitDto {
  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  notes?: string;

  @IsOptional()
  @IsEnum(VisitOutcome)
  outcome?: VisitOutcome;

  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  resultSummary?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  nextAction?: string | null;

  @IsOptional()
  @IsISO8601()
  followUpAt?: string | null;

  @IsOptional()
  @IsBoolean()
  createFollowUpTask?: boolean;

  @IsOptional()
  @IsUUID()
  followUpAssignedUserId?: string | null;
}
