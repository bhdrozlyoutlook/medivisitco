import { ConflictException, Injectable } from '@nestjs/common';
import type { SignupRequest } from '@prisma/client';
import { PrismaService } from '../common/database/prisma.service';
import { CreateSignupRequestDto } from './dto/create-signup-request.dto';

@Injectable()
export class SignupRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateSignupRequestDto): Promise<SignupRequest> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.signupRequest.findFirst({
      where: { email, status: { in: ['PENDING', 'APPROVED'] } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'Bu e-posta adresiyle açık veya onaylanmış bir başvuru zaten var.',
      );
    }

    return this.prisma.signupRequest.create({
      data: {
        companyName: dto.companyName.trim(),
        contactName: dto.contactName.trim(),
        email,
        phone: dto.phone?.trim() || null,
        sector: dto.sector?.trim() || null,
        estimatedUserCount: dto.estimatedUserCount,
        message: dto.message?.trim() || null,
      },
    });
  }
}
