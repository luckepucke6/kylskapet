import { supabase } from '../../lib/supabase';
import type { ItemCategory } from '../inventory/types';

const networkErrors = new WeakSet<Error>();
const scannedItemsErrors = new WeakSet<Error>();

export function isScannedItemsNetworkError(reason: unknown): boolean {
  return reason instanceof Error && networkErrors.has(reason);
}

function scannedItemsError(message: string, networkError: boolean): Error {
  const error = new Error(message);
  scannedItemsErrors.add(error);
  if (networkError) networkErrors.add(error);
  return error;
}

export interface ScannedItemInput {
  householdId: string;
  barcode: string;
  placeId: string;
  name: string;
  category: ItemCategory;
  imageUrl: string | null;
  count: number;
}

export async function addScannedItems(
  items: ScannedItemInput[],
  requestId: string = crypto.randomUUID(),
): Promise<void> {
  if (!items.length) return;
  try {
    const { error } = await supabase.rpc('add_scanned_items', {
      scanned_items: items.map((item) => ({
        household_id: item.householdId,
        barcode: item.barcode,
        place_id: item.placeId,
        name: item.name,
        category: item.category,
        image_url: item.imageUrl,
        count: item.count,
        request_id: requestId,
      })),
    });
    if (error) throw scannedItemsError(error.message, !error.code);
  } catch (reason) {
    if (reason instanceof Error && scannedItemsErrors.has(reason)) throw reason;
    throw scannedItemsError(
      reason instanceof Error ? reason.message : 'Batchregistreringen misslyckades.',
      true,
    );
  }
}
