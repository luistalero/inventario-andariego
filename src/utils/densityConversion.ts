import type { LiquidConversionSnapshot } from '../types/inventory';
import { parseQuantityString } from './quantityMath';

export interface LiquidDensityProduct {
  id: string;
  name: string;
}

/**
 * Únicamente los 5 productos autorizados para conversión de masa (gr/kg)
 * a volumen (ml) mediante densidad individual configurable (g/ml).
 * Sin valores iniciales predeterminados.
 */
export const LIQUID_DENSITY_PRODUCTS: readonly LiquidDensityProduct[] = [
  { id: 'mat_aceite', name: 'Aceite' },
  { id: 'mat_vinagre', name: 'Vinagre' },
  { id: 'mat_salsa_maracuya', name: 'Salsa de Maracuyá' },
  { id: 'mat_salsa_picante', name: 'Salsa Picante' },
  { id: 'mat_mayonesa', name: 'Mayonesa' },
] as const;

const LIQUID_PRODUCT_ID_SET = new Set(
  LIQUID_DENSITY_PRODUCTS.map((item) => item.id),
);

export const MAX_REASONABLE_DENSITY = 20;

export function isDensityConfigurableProduct(productId: string): boolean {
  return LIQUID_PRODUCT_ID_SET.has(productId);
}

export type DensityValidationResult =
  | { ok: true; value: number }
  | { ok: false; error: string };

export function validateDensityInput(raw: string): DensityValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'Ingresa una densidad en g/ml (ej: 0.92).',
    };
  }

  const match = /^([+-]?\d+(?:[.,]\d+)?)$/.exec(trimmed);
  if (!match) {
    return {
      ok: false,
      error: 'La densidad debe ser un número decimal válido (ej: 0.92 o 0,92).',
    };
  }

  const value = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) {
    return {
      ok: false,
      error: 'La densidad debe ser estrictamente mayor que cero.',
    };
  }

  if (value > MAX_REASONABLE_DENSITY) {
    return {
      ok: false,
      error: `La densidad no puede superar ${MAX_REASONABLE_DENSITY} g/ml.`,
    };
  }

  return {
    ok: true,
    value: Number(value.toPrecision(12)),
  };
}

/**
 * Calcula la conversión gramos -> mililitros usando exclusivamente:
 * mililitros = gramos / densidad (g/ml)
 * Solo aplica si el producto está habilitado, tiene densidad > 0 y la cantidad
 * está expresada en masa ('gr' o 'kg') con valor > 0.
 */
export function calculateLiquidConversion(
  productId: string,
  quantityRaw: string,
  density: number | undefined,
): LiquidConversionSnapshot | null {
  if (!isDensityConfigurableProduct(productId)) {
    return null;
  }

  if (typeof density !== 'number' || !Number.isFinite(density) || density <= 0) {
    return null;
  }

  const parsed = parseQuantityString(quantityRaw);
  if (parsed.kind !== 'valid' || parsed.family !== 'mass' || parsed.value <= 0) {
    return null;
  }

  const grams = Number((parsed.value * parsed.factorToBase).toPrecision(12));
  const milliliters = Number((grams / density).toFixed(4));

  return {
    productId,
    grams,
    density,
    milliliters,
  };
}

export function formatMillilitersForDisplay(ml: number): string {
  const rounded = Number(ml.toFixed(2));
  return `${rounded} ml`;
}

export function formatQuantityWithConversion(
  quantityRaw: string,
  snapshot: LiquidConversionSnapshot | undefined,
): string {
  const trimmed = quantityRaw.trim();
  if (!trimmed || !snapshot) {
    return quantityRaw;
  }

  if (
    !Number.isFinite(snapshot.milliliters) ||
    snapshot.milliliters <= 0 ||
    !Number.isFinite(snapshot.density) ||
    snapshot.density <= 0
  ) {
    return quantityRaw;
  }

  return `${trimmed} / ${Math.round(snapshot.milliliters)} ml`;
}
