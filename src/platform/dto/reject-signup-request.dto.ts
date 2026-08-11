import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RejectSignupRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  adminNote?: string;
}
