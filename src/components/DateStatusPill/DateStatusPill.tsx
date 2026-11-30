import { ClockCountdown, WarningCircle } from '@phosphor-icons/react';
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
  const Icon = status === 'expired' ? WarningCircle : ClockCountdown;

  return (
    <span className={`sk-pill sk-pill--${status}`}>
      <Icon weight="bold" aria-hidden="true" />
      {label}
    </span>
  );
}
