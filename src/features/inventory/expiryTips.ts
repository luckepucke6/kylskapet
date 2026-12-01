import type { ItemCategory } from './types';

type ExpiryTip = { days: number; label: string; note: string };

const NOTE = 'Allmänt tips – kontrollera alltid förpackningens datum och skicket.';

export function expiryTip(
  category: ItemCategory,
  opts?: { opened?: boolean },
): ExpiryTip | null {
  const opened = opts?.opened === true;
  let days: number;
  let label: string;

  switch (category) {
    case 'dairy':
      days = opened ? 3 : 7;
      label = 'Kyl och mejeri';
      break;
    case 'meat':
      days = opened ? 1 : 2;
      label = 'Kött';
      break;
    case 'produce':
      days = opened ? 3 : 5;
      label = 'Grönsaker';
      break;
    case 'dry':
      days = opened ? 30 : 90;
      label = 'Skafferivaror';
      break;
    case 'spice':
      days = opened ? 90 : 180;
      label = 'Kryddor';
      break;
    case 'frozen':
      days = opened ? 30 : 90;
      label = 'Fryst';
      break;
    case 'bread':
      days = opened ? 2 : 4;
      label = 'Bröd';
      break;
    case 'drink':
      days = opened ? 3 : 7;
      label = 'Dryck';
      break;
    case 'other':
      days = opened ? 1 : 3;
      label = 'Övrigt';
      break;
    default:
      return null;
  }

  return { days, label, note: NOTE };
}
