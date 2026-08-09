import { Module } from '@nestjs/common';

// Organization, user, role and permission persistence belongs to this boundary.
// HTTP administration endpoints can be added here without coupling auth providers
// to CRM authorization data.
@Module({})
export class IdentityModule {}
