import { Icon } from '../../icons';
import { daysUntil, expiryStatus } from '../../lib/dates';

export interface DateStatusPillProps {
  date: string | Date | null | undefined;
  now?: Date;
}

export function DateStatusPill({ date, now }: DateStatusPillProps) {
  const status = expiryStatus(date, now);
  if (status === null || status === 'ok') return null;

  const remainingDays = daysUntil(date, now);
  const label =
    status === 'expired'
      ? remainingDays === -1
        ? 'Gick ut igår'
        : `Gick ut för ${Math.abs(remainingDays ?? 0)} dagar sedan`
      : remainingDays === 0
        ? 'Idag'
        : remainingDays === 1
          ? 'Imorgon'
          : `Om ${remainingDays} dagar`;

  return (
    <span className={`sk-pill sk-pill--${status}`}>
      <Icon name={status === 'expired' ? 'warning' : 'clock'} />
      {label}
    </span>
  );
}
