import { Module } from '@nestjs/common';
import { IdentityController } from './identity.controller';
import { IdentityService } from './identity.service';

// Organization, user, role and permission persistence belongs to this boundary.
// HTTP administration endpoints can be added here without coupling auth providers
// to CRM authorization data.
@Module({ controllers: [IdentityController], providers: [IdentityService] })
export class IdentityModule {}
