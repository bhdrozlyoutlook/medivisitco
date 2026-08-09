import { IsOptional, IsString, MaxLength } from 'class-validator';
import { CursorPaginationDto } from '../../common/pagination/cursor-pagination.dto';

export class ListCustomersDto extends CursorPaginationDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;
}
