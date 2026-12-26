import {
  AJO_EXTRA_UNIT,
  LEGACY_QUICK_STATES,
  LEGACY_REPLACEABLE_UNITS,
  PORTION_ITEMS,
  QUICK_STATES,
  QUICK_UNITS,
  getAllProductItems,
} from '../data/inventorySchema';
import type { InventoryRecord } from '../types/inventory';

export function generateInventoryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `inv_${crypto.randomUUID()}`;
  }
  return `inv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getBackupFilename(dateIso = getTodayIsoDate()): string {
  return `backup_andariego_${dateIso}.json`;
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function formatDisplayDate(value: string): string {
  if (!value) return 'Sin fecha';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  return value;
}

export function formatSavedTime(isoTimestamp: string | null): string {
  if (!isoTimestamp) return '';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Aplica una unidad rápida al valor actual sin obligar a usarla.
 * Si el valor ya termina en otra unidad conocida, la reemplaza.
 */
export function applyQuickUnit(currentValue: string, unit: string): string {
  const trimmed = currentValue.trim();
  if (!trimmed) {
    return unit;
  }

  const allStates: readonly string[] = [
    ...QUICK_STATES,
    ...LEGACY_QUICK_STATES,
  ];
  const isQuickState = allStates.some(
    (state) => state.toLowerCase() === trimmed.toLowerCase(),
  );
  if (isQuickState) {
    return unit;
  }

  // Ordenar de mayor a menor longitud para que "paquetes" o "litros" coincidan antes que "paquete" o "litro"
  const allUnits = [
    ...QUICK_UNITS,
    AJO_EXTRA_UNIT,
    ...LEGACY_REPLACEABLE_UNITS,
  ].sort((a, b) => b.length - a.length);

  const unitsPattern = allUnits
    .map((u) => u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  const trailingUnitRegex = new RegExp(`(?:^|\\s+)(?:${unitsPattern})$`, 'i');

  if (trailingUnitRegex.test(trimmed)) {
    const base = trimmed.replace(trailingUnitRegex, '').trim();
    return base ? `${base} ${unit}` : unit;
  }

  return `${trimmed} ${unit}`;
}

export interface InventoryProgress {
  filledProducts: number;
  totalProducts: number;
  filledPortions: number;
  totalPortions: number;
  checkedSuppliers: number;
  percentage: number;
}

export function calculateInventoryProgress(
  record: InventoryRecord,
): InventoryProgress {
  const allProducts = getAllProductItems();
  const totalProducts = allProducts.length;
  const filledProducts = allProducts.filter(
    (item) => (record.quantities[item.id] ?? '').trim().length > 0,
  ).length;

  const totalPortions = PORTION_ITEMS.length;
  const filledPortions = PORTION_ITEMS.filter((p) => {
    const val = record.portions[p.id];
    return (
      (val?.gramaje ?? '').trim().length > 0 ||
      (val?.porciones ?? '').trim().length > 0
    );
  }).length;

  const checkedBase = Object.values(record.supplierChecks).filter(Boolean).length;
  const checkedExtra = record.extraSupplierRows.filter(
    (row) => row.checked && row.name.trim().length > 0,
  ).length;

  const totalSteps = totalProducts + totalPortions;
  const completedSteps = filledProducts + filledPortions;
  const percentage =
    totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;

  return {
    filledProducts,
    totalProducts,
    filledPortions,
    totalPortions,
    checkedSuppliers: checkedBase + checkedExtra,
    percentage,
  };
}
