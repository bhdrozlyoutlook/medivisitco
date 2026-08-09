import { Global, Module } from '@nestjs/common';
import { AUTHENTICATION_PROVIDER } from './auth.types';
import { PlaceholderAuthProvider } from './placeholder-auth.provider';

@Global()
@Module({
  providers: [
    PlaceholderAuthProvider,
    {
      provide: AUTHENTICATION_PROVIDER,
      useExisting: PlaceholderAuthProvider,
    },
  ],
  exports: [AUTHENTICATION_PROVIDER],
})
export class AuthModule {}
