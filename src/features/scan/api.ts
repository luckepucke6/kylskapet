import { supabase } from '../../lib/supabase';
import type { DateKind, ItemCategory, QtyType } from '../inventory/types';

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
  dateKind?: DateKind | null;
}

export function scannedItemPayload(item: ScannedItemInput, requestId: string, version: 1 | 2 = 2) {
  const common = {
    household_id: item.householdId,
    request_id: requestId,
    place_id: item.placeId,
    barcode: item.barcode,
    name: item.name,
    category: item.category,
    image_url: item.imageUrl,
  };
  if (version === 1) return { ...common, count: item.count };
  return {
    ...common,
    scans: item.scans,
    qty_type: item.qtyType,
    count: item.qtyType === 'count' ? item.count : null,
    level: item.qtyType === 'level' ? item.level : null,
    amount: item.qtyType === 'weight' ? item.amount : null,
    unit: item.qtyType === 'weight' ? item.unit : null,
    expires_on: item.expiresOn,
    // Låsta försök från äldre klienter behåller sin ursprungliga nyttolast.
    ...(item.dateKind !== undefined ? { date_kind: item.dateKind } : {}),
  };
}

export function isMissingScanRpc(code?: string): boolean {
  return code === 'PGRST202' || code === '42883';
}

export const SCAN_RPC_UPDATE_MESSAGE = 'Databasen behöver uppdateras innan skannade varor kan sparas.';

export async function addScannedItems(
  items: ScannedItemInput[],
  requestId: string = crypto.randomUUID(),
): Promise<void> {
  if (!items.length) return;
  try {
    const { error } = await supabase.rpc('add_scanned_items_v2', {
      scanned_items: items.map((item) => scannedItemPayload(item, requestId)),
    });
    if (error) {
      if (isMissingScanRpc(error.code)) throw scannedItemsError(SCAN_RPC_UPDATE_MESSAGE, false);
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
