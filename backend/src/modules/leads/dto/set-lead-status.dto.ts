import { IsIn } from 'class-validator';

import { LEAD_STATUSES, type LeadStatus } from '../fields/lead-system-fields';

export class SetLeadStatusDTO {
  @IsIn(LEAD_STATUSES)
  status: LeadStatus;
}
