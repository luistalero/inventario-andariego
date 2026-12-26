import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SEDE,
  EXTRA_SUPPLIER_ROWS_COUNT,
  INVENTORY_CATEGORIES,
  PORTION_ITEMS,
  QUICK_STATES,
  QUICK_UNITS,
  SPECIAL_FULL_ROW_ITEM,
  SUPPLIER_GROUPS,
  createEmptyInventoryRecord,
  getAllProductItems,
  getQuickUnitsForProduct,
} from '../data/inventorySchema';
import { applyQuickUnit } from '../utils/inventoryHelpers';

describe('inventorySchema', () => {
  it('contiene todas las categorías y cantidades exactas de productos de Hoja 1 y Hoja 2', () => {
    expect(INVENTORY_CATEGORIES.map((c) => c.id)).toEqual([
      'vegetales',
      'desechables',
      'chiles',
      'materiales',
      'implementos_cocina',
      'bebidas',
      'implementos_aseo',
      'especias',
    ]);

    const countsByCategory = Object.fromEntries(
      INVENTORY_CATEGORIES.map((c) => [c.id, c.items.length]),
    );

    expect(countsByCategory).toEqual({
      vegetales: 10,
      desechables: 15,
      chiles: 4,
      materiales: 21,
      implementos_cocina: 6,
      bebidas: 15,
      implementos_aseo: 10,
      especias: 12,
    });

    // 93 productos totales (con ADOBO PREPARADO integrado en especias)
    expect(getAllProductItems()).toHaveLength(93);
    expect(SPECIAL_FULL_ROW_ITEM.id).toBe('esp_adobo_preparado');
    expect(SPECIAL_FULL_ROW_ITEM.name).toBe('ADOBO PREPARADO');
    expect(PORTION_ITEMS).toHaveLength(4);
    expect(SUPPLIER_GROUPS).toHaveLength(7);
    expect(EXTRA_SUPPLIER_ROWS_COUNT).toBe(4);
  });

  it('define exactamente las siete unidades rápidas, Cabezas solo para Ajo, estados permitidos y reemplazo limpio de unidades históricas', () => {
    expect(QUICK_UNITS).toEqual([
      'und',
      'gr',
      'kg',
      'litro',
      'litros',
      'paquete',
      'paquetes',
    ]);
    expect(QUICK_STATES).toEqual(['No hay', 'Por Preparar']);

    expect(getQuickUnitsForProduct('veg_ajo')).toEqual([
      'und',
      'gr',
      'kg',
      'litro',
      'litros',
      'paquete',
      'paquetes',
      'Cabezas',
    ]);
    expect(getQuickUnitsForProduct('mat_aceite')).toEqual([...QUICK_UNITS]);
    expect(getQuickUnitsForProduct('mat_mayonesa')).toEqual([...QUICK_UNITS]);
    expect(getQuickUnitsForProduct('mat_salsa_soya')).toEqual([
      ...QUICK_UNITS,
      'envase',
    ]);
    expect(getQuickUnitsForProduct('mat_salsa_chipotle')).toEqual([
      ...QUICK_UNITS,
      'envase',
    ]);

    // Reemplazo limpio sin concatenar unidades actuales ni heredadas
    expect(applyQuickUnit('1 tarro', 'litro')).toBe('1 litro');
    expect(applyQuickUnit('2 tarros', 'litros')).toBe('2 litros');
    expect(applyQuickUnit('15 Cabezas', 'kg')).toBe('15 kg');
    expect(applyQuickUnit('3 Paquetes', 'paquete')).toBe('3 paquete');
    expect(applyQuickUnit('--', 'und')).toBe('und');
  });

  it('no tiene identificadores duplicados en productos, categorías, porciones ni proveedores', () => {
    const categoryIds = INVENTORY_CATEGORIES.map((c) => c.id);
    expect(new Set(categoryIds).size).toBe(categoryIds.length);

    const productIds = getAllProductItems().map((p) => p.id);
    expect(new Set(productIds).size).toBe(productIds.length);

    const portionIds = PORTION_ITEMS.map((p) => p.id);
    expect(new Set(portionIds).size).toBe(portionIds.length);

    const supplierGroupIds = SUPPLIER_GROUPS.map((g) => g.id);
    expect(new Set(supplierGroupIds).size).toBe(supplierGroupIds.length);

    const supplierItemIds = SUPPLIER_GROUPS.flatMap((g) =>
      g.items.map((item) => item.id),
    );
    expect(new Set(supplierItemIds).size).toBe(supplierItemIds.length);

    // Ningún ID de producto debe colisionar con porciones o proveedores
    const allIds = [
      ...categoryIds,
      ...productIds,
      ...portionIds,
      ...supplierGroupIds,
      ...supplierItemIds,
    ];
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it('aplica las decisiones funcionales de nombres y ortografía', () => {
    const allProducts = getAllProductItems().map((p) => p.name);
    expect(allProducts).toContain('Contenedor 24oz');
    expect(allProducts).not.toContain('Concenedor 24oz');
    expect(allProducts).toContain('Queso Mozzarella');

    const avipolu = SUPPLIER_GROUPS.find((g) => g.id === 'prov_avipolu');
    expect(avipolu?.name).toBe('DISTRIBUCIONES - AVIPOLU');
  });

  it('crea registros vacíos sin cantidades de ejemplo y con sede inicial editable', () => {
    const record = createEmptyInventoryRecord('inv-test-1');
    expect(record.header.sede).toBe(DEFAULT_SEDE);
    expect(record.header.fecha).toBe('');
    expect(record.header.responsable).toBe('');
    expect(record.observations).toBe('');
    expect(record.extraSupplierRows).toHaveLength(4);

    for (const val of Object.values(record.quantities)) {
      expect(val).toBe('');
    }
    for (const portion of Object.values(record.portions)) {
      expect(portion.gramaje).toBe('');
      expect(portion.porciones).toBe('');
    }
    for (const checked of Object.values(record.supplierChecks)) {
      expect(checked).toBe(false);
    }
  });
});
