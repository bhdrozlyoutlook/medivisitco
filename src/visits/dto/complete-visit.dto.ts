import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CompleteVisitDto {
  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  notes?: string;
}
