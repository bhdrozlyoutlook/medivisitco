import {
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateTaskDto {
  @IsUUID()
  customerId: string;

  @IsOptional()
  @IsUUID()
  visitId?: string | null;

  @IsOptional()
  @IsUUID()
  assignedUserId?: string | null;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  description?: string | null;

  @IsOptional()
  @IsISO8601()
  dueAt?: string | null;
}
