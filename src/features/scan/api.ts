import { supabase } from '../../lib/supabase';
import type { ItemCategory, QtyType } from '../inventory/types';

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
  scans: number;
  qtyType: QtyType;
  count: number;
  level: number;
  amount: number | null;
  unit: 'g' | 'ml' | null;
  expiresOn: string | null;
}

export async function addScannedItems(
  items: ScannedItemInput[],
  requestId: string = crypto.randomUUID(),
): Promise<void> {
  if (!items.length) return;
  try {
    const scannedItems = items.map((item) => ({
      household_id: item.householdId,
      request_id: requestId,
      place_id: item.placeId,
      barcode: item.barcode,
      name: item.name,
      category: item.category,
      image_url: item.imageUrl,
      scans: item.scans,
      qty_type: item.qtyType,
      count: item.qtyType === 'count' ? item.count : null,
      level: item.qtyType === 'level' ? item.level : null,
      amount: item.qtyType === 'weight' ? item.amount : null,
      unit: item.qtyType === 'weight' ? item.unit : null,
      expires_on: item.expiresOn,
    }));
    const { error } = await supabase.rpc('add_scanned_items_v2', {
      scanned_items: scannedItems,
    });
    if (error?.code === 'PGRST202' || error?.code === '42883') {
      const supportsLegacy = items.every(
        (item) => item.qtyType === 'count' && item.expiresOn === null && item.count === item.scans,
      );
      if (!supportsLegacy) {
        throw scannedItemsError(
          'Databasen behöver uppdateras innan datum och mängd kan sparas. Ta bort datum eller välj antal, eller vänta på uppdateringen.',
          false,
        );
      }
      const legacyResult = await supabase.rpc('add_scanned_items', {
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
      if (legacyResult.error) throw scannedItemsError(legacyResult.error.message, !legacyResult.error.code);
    } else if (error) {
      throw scannedItemsError(error.message, !error.code);
    }
  } catch (reason) {
    if (reason instanceof Error && scannedItemsErrors.has(reason)) throw reason;
    throw scannedItemsError(
      reason instanceof Error ? reason.message : 'Batchregistreringen misslyckades.',
      true,
    );
  }
}
