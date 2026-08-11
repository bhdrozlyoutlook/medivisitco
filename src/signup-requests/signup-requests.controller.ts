import { Body, Controller, Post } from '@nestjs/common';
import { Public } from '../common/auth/decorators/public.decorator';
import { CreateSignupRequestDto } from './dto/create-signup-request.dto';
import { SignupRequestsService } from './signup-requests.service';

@Public()
@Controller('v1/signup-requests')
export class SignupRequestsController {
  constructor(private readonly signupRequests: SignupRequestsService) {}

  @Post()
  create(@Body() dto: CreateSignupRequestDto) {
    return this.signupRequests.create(dto);
  }
}
