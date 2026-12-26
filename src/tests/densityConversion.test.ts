import { describe, expect, it } from 'vitest';
import {
  LIQUID_DENSITY_PRODUCTS,
  calculateLiquidConversion,
  formatQuantityWithConversion,
  isDensityConfigurableProduct,
  validateDensityInput,
} from '../utils/densityConversion';

describe('v1.4 Fase 2 — densityConversion (cálculos y validaciones)', () => {
  it('habilita exactamente los 5 productos configurables y excluye crema de leche, soya y chipotle', () => {
    expect(LIQUID_DENSITY_PRODUCTS.map((p) => p.id)).toEqual([
      'mat_aceite',
      'mat_vinagre',
      'mat_salsa_maracuya',
      'mat_salsa_picante',
      'mat_mayonesa',
    ]);
    expect(isDensityConfigurableProduct('mat_aceite')).toBe(true);
    expect(isDensityConfigurableProduct('mat_crema_leche')).toBe(false);
    expect(isDensityConfigurableProduct('mat_salsa_soya')).toBe(false);
    expect(isDensityConfigurableProduct('mat_salsa_chipotle')).toBe(false);
  });

  it('valida densidad estrictamente mayor que cero y rechaza vacía, cero, negativa, NaN e Infinity', () => {
    expect(validateDensityInput('0.92')).toEqual({ ok: true, value: 0.92 });
    expect(validateDensityInput('1,05')).toEqual({ ok: true, value: 1.05 });

    expect(validateDensityInput('').ok).toBe(false);
    expect(validateDensityInput('0').ok).toBe(false);
    expect(validateDensityInput('-0.9').ok).toBe(false);
    expect(validateDensityInput('NaN').ok).toBe(false);
    expect(validateDensityInput('Infinity').ok).toBe(false);
    expect(validateDensityInput('abc').ok).toBe(false);
  });

  it('calcula conversión gr -> ml y kg -> ml sin acumular redondeos previos', () => {
    // 450 gr / 0.92 = 489.1304 ml -> en PNG: "450 gr / 489 ml"
    const convGr = calculateLiquidConversion('mat_aceite', '450 gr', 0.92);
    expect(convGr).not.toBeNull();
    expect(convGr?.grams).toBe(450);
    expect(convGr?.density).toBe(0.92);
    expect(convGr?.milliliters).toBeCloseTo(489.1304, 3);
    expect(formatQuantityWithConversion('450 gr', convGr ?? undefined)).toBe(
      '450 gr / 489 ml',
    );

    // 1.5 kg / 1.05 = 1428.5714 ml -> en PNG: "1.5 kg / 1429 ml"
    const convKg = calculateLiquidConversion('mat_vinagre', '1.5 kg', 1.05);
    expect(convKg).not.toBeNull();
    expect(convKg?.grams).toBe(1500);
    expect(convKg?.milliliters).toBeCloseTo(1428.5714, 3);
    expect(formatQuantityWithConversion('1.5 kg', convKg ?? undefined)).toBe(
      '1.5 kg / 1429 ml',
    );
  });

  it('no convierte productos sin densidad, productos excluidos ni unidades no-masa', () => {
    expect(
      calculateLiquidConversion('mat_aceite', '450 gr', undefined),
    ).toBeNull();
    expect(calculateLiquidConversion('mat_aceite', '450 gr', 0)).toBeNull();
    expect(
      calculateLiquidConversion('mat_salsa_soya', '500 gr', 1.1),
    ).toBeNull();
    expect(
      calculateLiquidConversion('mat_aceite', '2 litros', 0.92),
    ).toBeNull();
    expect(
      calculateLiquidConversion('mat_aceite', '3 envase', 0.92),
    ).toBeNull();
    expect(
      calculateLiquidConversion('mat_aceite', 'No hay', 0.92),
    ).toBeNull();
    expect(formatQuantityWithConversion('450 gr', undefined)).toBe('450 gr');
  });
});
