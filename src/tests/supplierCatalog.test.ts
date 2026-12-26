import { describe, expect, it } from 'vitest';
import {
  INVENTORY_CATEGORIES,
  SUPPLIER_GROUPS,
  getAllProductItems,
} from '../data/inventorySchema';
import {
  MAIN_TO_SUPPLIER_ITEM_MAP,
  UNASSIGNED_GROUP_NAME,
  getAllPurchaseChecklistGroups,
  getUnassignedSupplierItems,
} from '../data/supplierCatalog';

describe('supplierCatalog (lista completa de compras)', () => {
  it('conserva los 7 proveedores originales con 53 productos tras la limpieza v1.4', () => {
    expect(SUPPLIER_GROUPS).toHaveLength(7);
    const totalSupplierProducts = SUPPLIER_GROUPS.reduce(
      (sum, g) => sum + g.items.length,
      0,
    );
    expect(totalSupplierProducts).toBe(53);
    expect(INVENTORY_CATEGORIES).toHaveLength(8);
  });

  it('incluye todos los productos del catálogo principal sin duplicados', () => {
    const allMainProducts = getAllProductItems();
    const groups = getAllPurchaseChecklistGroups();

    expect(groups).toHaveLength(8);
    expect(groups[7].name).toBe(UNASSIGNED_GROUP_NAME);

    const allChecklistIds = groups.flatMap((g) => g.items.map((i) => i.id));
    expect(new Set(allChecklistIds).size).toBe(allChecklistIds.length);

    const unassignedIds = new Set(
      getUnassignedSupplierItems().map((i) => i.id),
    );
    const knownSupplierIds = new Set(
      SUPPLIER_GROUPS.flatMap((g) => g.items.map((i) => i.id)),
    );

    for (const product of allMainProducts) {
      const mappedSupplierId = MAIN_TO_SUPPLIER_ITEM_MAP[product.id];
      if (mappedSupplierId) {
        expect(knownSupplierIds.has(mappedSupplierId)).toBe(true);
        expect(unassignedIds.has(`unassigned_${product.id}`)).toBe(false);
      } else {
        expect(unassignedIds.has(`unassigned_${product.id}`)).toBe(true);
      }
    }
  });

  it('agrupa en SIN PROVEEDOR ASIGNADO únicamente los productos sin proveedor conocido', () => {
    const unassignedNames = getUnassignedSupplierItems().map((i) => i.name);

    // Productos sin proveedor conocido
    expect(unassignedNames).toContain('Arroz');
    expect(unassignedNames).toContain('Birriamen');
    expect(unassignedNames).toContain('Bolsa de Basura');
    expect(unassignedNames).toContain('Cuchara');
    expect(unassignedNames).toContain('Agua P600');
    expect(unassignedNames).toContain('Fab');
    expect(unassignedNames).toContain('Pimienta Picante');
    expect(unassignedNames).toContain('ADOBO PREPARADO');

    // Productos ya representados en proveedores conocidos NO deben repetirse
    expect(unassignedNames).not.toContain('Aguacate');
    expect(unassignedNames).not.toContain('Bolsa 10kg');
    expect(unassignedNames).not.toContain('Contenedor 24oz');
    expect(unassignedNames).not.toContain('Servilletas');
    expect(unassignedNames).not.toContain('Ancho');
    expect(unassignedNames).not.toContain('Nachos');
    expect(unassignedNames).not.toContain('Mayonesa');
    expect(unassignedNames).not.toContain('Coca Cola 1,5LT');
    expect(unassignedNames).not.toContain('Tomillo');
  });

  it('asocia Corozo, Maracuyá y Tamarindo de Vegetales y Bebidas a una sola casilla en MERCADO PÚBLICO DE VALLEDUPAR sin duplicarlos', () => {
    expect(MAIN_TO_SUPPLIER_ITEM_MAP.veg_corozo).toBe('prov_mv_corozo');
    expect(MAIN_TO_SUPPLIER_ITEM_MAP.beb_corozo).toBe('prov_mv_corozo');

    expect(MAIN_TO_SUPPLIER_ITEM_MAP.veg_maracuya_f).toBe('prov_mv_maracuya');
    expect(MAIN_TO_SUPPLIER_ITEM_MAP.beb_maracuya).toBe('prov_mv_maracuya');

    expect(MAIN_TO_SUPPLIER_ITEM_MAP.veg_tamarindo).toBe('prov_mv_tamarindo');
    expect(MAIN_TO_SUPPLIER_ITEM_MAP.beb_tamarindo).toBe('prov_mv_tamarindo');

    const unassignedNames = getUnassignedSupplierItems().map((i) => i.name);
    expect(unassignedNames).not.toContain('Corozo');
    expect(unassignedNames).not.toContain('Maracuyá');
    expect(unassignedNames).not.toContain('Maracuyá (F)');
    expect(unassignedNames).not.toContain('Tamarindo');
  });
});
