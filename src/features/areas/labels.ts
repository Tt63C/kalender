import type { OCCASIONS } from '@/shared/models/enums';

import type { AreaScope } from './mode';

export const SCOPE_LABELS: Record<AreaScope, string> = { work: 'Arbeit', private: 'Privat' };

export const OCCASION_LABELS: Record<(typeof OCCASIONS)[number], string> = {
  casual: 'Alltag',
  smart: 'Schick',
  set: 'Set',
  sport: 'Sport',
};
