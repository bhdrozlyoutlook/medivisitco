import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';
import { CustomerContentController } from './customer-content.controller';
import { CustomerContentService } from './customer-content.service';
import { StorageModule } from '../common/storage/storage.module';
import { CustomerContactsController } from './customer-contacts.controller';
import { CustomerContactsService } from './customer-contacts.service';

@Module({
  imports: [StorageModule],
  controllers: [
    CustomersController,
    CustomerContentController,
    CustomerContactsController,
  ],
  providers: [
    CustomersService,
    CustomerContentService,
    CustomerContactsService,
  ],
})
export class CustomersModule {}
