import { Icon } from '../../icons';
import { assessDate, type DateAssessmentInput } from '../../lib/dateRules';
import { daysUntil, expiryStatus } from '../../lib/dates';

export interface DateStatusPillProps {
  date: string | Date | null | undefined;
  now?: Date;
  id?: string;
  item?: Omit<DateAssessmentInput, 'expiresOn' | 'now'>;
}

const stockholmDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm' });

export function DateStatusPill({ date, now, id, item }: DateStatusPillProps) {
  if (item) {
    const assessment = assessDate({ ...item, expiresOn: date, now });
    if (assessment.level === 'none') return null;

    const warning = (
      assessment.level === 'warn' || assessment.level === 'expired_use_by' || assessment.level === 'check'
    );
    const upcoming = assessment.level === 'notice' && assessment.includeInEatSoon;
    const icon = warning ? 'warning' : upcoming ? 'clock' : assessment.level === 'notice' ? 'info' : null;
    const style = warning ? ' sk-pill--expired' : upcoming ? ' sk-pill--soon' : '';
    const dateToCheck = assessment.level === 'check' && assessment.daysLeft !== null && date != null
      ? stockholmDate.format(new Date(date))
      : null;

    return (
      <span id={id} className={`sk-pill whitespace-normal!${style}`} title={assessment.explanation}>
        {icon && <Icon name={icon} />}
        <span>
          {assessment.label}
          {dateToCheck && <small className="block text-[inherit]">{assessment.term} {dateToCheck}</small>}
        </span>
      </span>
    );
  }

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
    <span id={id} className={`sk-pill sk-pill--${status}`}>
      <Icon name={status === 'expired' ? 'warning' : 'clock'} />
      {label}
    </span>
  );
}
