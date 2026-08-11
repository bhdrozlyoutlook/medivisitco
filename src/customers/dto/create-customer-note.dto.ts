import { IsString, Length } from 'class-validator';

export class CreateCustomerNoteDto {
  @IsString()
  @Length(1, 5000)
  body!: string;
}
