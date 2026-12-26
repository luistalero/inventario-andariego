// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { renderSheet1Canvas } from '../components/export/renderSheet1';
import { renderSheet2Canvas } from '../components/export/renderSheet2';
import {
  EXTRA_SUPPLIER_ROWS_COUNT,
  SUPPLIER_GROUPS,
  createEmptyInventoryRecord,
  getAllProductItems,
  getQuickUnitsForProduct,
} from '../data/inventorySchema';
import {
  MAIN_TO_SUPPLIER_ITEM_MAP,
  getAllPurchaseChecklistGroups,
  getUnassignedSupplierItems,
} from '../data/supplierCatalog';
import {
  deleteInventory,
  exportInventoriesBackup,
  getInventoryById,
  importInventoriesWithResolution,
  listInventories,
  parseBackupJson,
  resetDbConnectionForTests,
  setActiveInventoryId,
} from '../db/inventoryDb';
import { isDensityConfigurableProduct } from '../utils/densityConversion';
import { accumulateQuantity } from '../utils/quantityMath';

describe('v1.4 Fase 3.2 — Limpieza de proveedores y unidad envase en Soya/Chipotle', () => {
  beforeEach(async () => {
    window.scrollTo = vi.fn();
    resetDbConnectionForTests();
    const existing = await listInventories();
    for (const item of existing) {
      await deleteInventory(item.id);
    }
    await setActiveInventoryId(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  it('retira únicamente las 3 entradas de proveedores y conserva 53 vinculados, 44 sin proveedor, 4 filas extra y productos clave', () => {
    const supplierItems = SUPPLIER_GROUPS.flatMap((g) => g.items);
    const supplierIds = supplierItems.map((i) => i.id);
    const supplierNames = supplierItems.map((i) => i.name);

    expect(supplierItems).toHaveLength(53);
    expect(supplierIds).not.toContain('prov_dc_contenedor_2oz');
    expect(supplierIds).not.toContain('prov_dc_bolsa_ziploc');
    expect(supplierIds).not.toContain('prov_d1_ramen');
    expect(supplierNames).not.toContain('Contenedor 2 onzas');
    expect(supplierNames).not.toContain('Bolsa Ziploc');
    expect(supplierNames).not.toContain('RAMEN');

    const unassigned = getUnassignedSupplierItems();
    expect(unassigned).toHaveLength(44);

    const allPurchaseGroups = getAllPurchaseChecklistGroups();
    const totalPurchaseItems = allPurchaseGroups.reduce(
      (sum, g) => sum + g.items.length,
      0,
    );
    expect(totalPurchaseItems).toBe(97);
    expect(EXTRA_SUPPLIER_ROWS_COUNT).toBe(4);

    // Productos que deben conservarse
    const allNames = [
      ...getAllProductItems().map((p) => p.name),
      ...supplierNames,
    ];
    expect(allNames).toContain('Contenedor 3oz');
    expect(allNames).toContain('Ziploc 6x9');
    expect(allNames).toContain('Ziploc Maracuyá');
    expect(allNames).toContain('Birriamen');
    expect(allNames).toContain('Pimienta negra entera');
    expect(allNames).toContain('Pimienta Picante');

    // Las 3 asociaciones compartidas intactas
    expect(MAIN_TO_SUPPLIER_ITEM_MAP.veg_corozo).toBe('prov_mv_corozo');
    expect(MAIN_TO_SUPPLIER_ITEM_MAP.beb_corozo).toBe('prov_mv_corozo');
    expect(MAIN_TO_SUPPLIER_ITEM_MAP.veg_maracuya_f).toBe('prov_mv_maracuya');
    expect(MAIN_TO_SUPPLIER_ITEM_MAP.beb_maracuya).toBe('prov_mv_maracuya');
    expect(MAIN_TO_SUPPLIER_ITEM_MAP.veg_tamarindo).toBe('prov_mv_tamarindo');
    expect(MAIN_TO_SUPPLIER_ITEM_MAP.beb_tamarindo).toBe('prov_mv_tamarindo');
  });

  it('habilita envase exclusivamente para Salsa de Soya y Salsa Chipotle, excluyéndolos de densidad y permitiendo sumar envases', async () => {
    expect(getQuickUnitsForProduct('mat_salsa_soya')).toContain('envase');
    expect(getQuickUnitsForProduct('mat_salsa_chipotle')).toContain('envase');
    expect(getQuickUnitsForProduct('mat_aceite')).not.toContain('envase');
    expect(getQuickUnitsForProduct('veg_ajo')).not.toContain('envase');
    expect(getQuickUnitsForProduct('veg_ajo')).toContain('Cabezas');

    expect(isDensityConfigurableProduct('mat_salsa_soya')).toBe(false);
    expect(isDensityConfigurableProduct('mat_salsa_chipotle')).toBe(false);

    // Acumulación en envase: 2 envase + 3 envase = 5 envase; incompatible con gr/und
    expect(accumulateQuantity('2 envase', '3', 'envase')).toEqual({
      ok: true,
      numericValue: 5,
      displayUnit: 'envase',
      formatted: '5 envase',
    });
    expect(accumulateQuantity('2 envase', '100', 'gr').ok).toBe(false);

    // Verificación en UI
    const user = userEvent.setup();
    render(<App />);
    await user.click(
      await screen.findByRole('button', { name: /Iniciar inventario nuevo/i }),
    );
    await user.click(await screen.findByRole('button', { name: 'Materiales' }));

    // En Materiales solo Salsa Chipotle y Salsa de Soya tienen botón envase (2 botones)
    const envaseButtons = await screen.findAllByRole('button', {
      name: 'envase',
    });
    expect(envaseButtons).toHaveLength(2);

    const chipotleInput = screen.getByLabelText('Salsa Chipotle');
    await user.type(chipotleInput, '2');
    await user.click(envaseButtons[0]);
    expect(chipotleInput).toHaveValue('2 envase');
  });

  it('importa y conserva claves históricas de supplierChecks de los 3 productos retirados sin errores', async () => {
    const legacy = createEmptyInventoryRecord('inv-legacy-sup');
    legacy.header.fecha = '2026-12-15';
    legacy.supplierChecks.prov_dc_bolsa_ziploc = true;
    legacy.supplierChecks.prov_dc_contenedor_2oz = false;
    legacy.supplierChecks.prov_d1_ramen = true;

    const parsed = parseBackupJson(
      JSON.stringify({
        schemaVersion: 1,
        exportedAt: '2026-12-15T12:00:00.000Z',
        inventories: [legacy],
      }),
    );

    const res = await importInventoriesWithResolution(parsed, 'skip');
    expect(res.importedNew).toBe(1);

    const restored = await getInventoryById('inv-legacy-sup');
    expect(restored?.supplierChecks.prov_dc_bolsa_ziploc).toBe(true);
    expect(restored?.supplierChecks.prov_dc_contenedor_2oz).toBe(false);
    expect(restored?.supplierChecks.prov_d1_ramen).toBe(true);

    const exported = await exportInventoriesBackup();
    expect(exported.inventories[0].supplierChecks.prov_d1_ramen).toBe(true);
  });

  it('renderiza Hoja 2 PNG sin las 3 entradas retiradas y conserva dimensiones 1654×2339 en ambas hojas', async () => {
    const textsH2: string[] = [];
    const originalGetContext = HTMLCanvasElement.prototype.getContext;

    HTMLCanvasElement.prototype.getContext = vi.fn(() => {
      return {
        fillStyle: '#000000',
        strokeStyle: '#000000',
        lineWidth: 1,
        font: '16px sans-serif',
        textAlign: 'left',
        textBaseline: 'alphabetic',
        fillRect: vi.fn(),
        strokeRect: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        stroke: vi.fn(),
        measureText: vi.fn((t: string) => ({ width: t.length * 8 })),
        fillText: vi.fn((t: string) => textsH2.push(t)),
      } as unknown as CanvasRenderingContext2D;
    }) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    try {
      const inv = createEmptyInventoryRecord('inv-png-f3');
      const canvas1 = await renderSheet1Canvas(inv);
      expect(canvas1.width).toBe(1654);
      expect(canvas1.height).toBe(2339);

      textsH2.length = 0;
      const canvas2 = await renderSheet2Canvas(inv);
      expect(canvas2.width).toBe(1654);
      expect(canvas2.height).toBe(2339);

      expect(textsH2).not.toContain('Contenedor 2 onzas');
      expect(textsH2).not.toContain('Bolsa Ziploc');
      expect(textsH2).not.toContain('RAMEN');
      expect(textsH2).toContain('Contenedor 3oz');
      expect(textsH2).toContain('Ziploc 6x9');
      expect(textsH2).toContain('Birriamen');
    } finally {
      HTMLCanvasElement.prototype.getContext = originalGetContext;
    }
  });
});
