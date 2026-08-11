import { PickType } from '@nestjs/mapped-types';
import { CompleteVisitDto } from './complete-visit.dto';

export class UpdateVisitResultDto extends PickType(CompleteVisitDto, [
  'outcome',
  'resultSummary',
  'nextAction',
  'followUpAt',
] as const) {}
