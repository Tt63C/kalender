export type CalendarAccess = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export type DeviceCalendar = {
  id: string;
  title: string;
  color: string | null;
  editable: boolean;
  /** Account, e.g. "iCloud". */
  source: string;
};
