import { SignupRequestStatus } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';
import { CursorPaginationDto } from '../../common/pagination/cursor-pagination.dto';

export class ListSignupRequestsDto extends CursorPaginationDto {
  @IsOptional()
  @IsEnum(SignupRequestStatus)
  status?: SignupRequestStatus;
}
