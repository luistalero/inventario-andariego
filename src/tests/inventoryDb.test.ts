import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyInventoryRecord } from '../data/inventorySchema';
import {
  createInventoryFromPrevious,
  deleteInventory,
  exportInventoriesBackup,
  getActiveInventoryId,
  getInventoryById,
  importInventoriesBackup,
  listInventories,
  resetDbConnectionForTests,
  saveInventory,
  setActiveInventoryId,
} from '../db/inventoryDb';

describe('inventoryDb', () => {
  beforeEach(async () => {
    resetDbConnectionForTests();
    const existing = await listInventories();
    for (const item of existing) {
      await deleteInventory(item.id);
    }
    await setActiveInventoryId(null);
  });

  it('guarda, recupera, lista y elimina inventarios en IndexedDB', async () => {
    const inv = createEmptyInventoryRecord('inv-1');
    inv.header.fecha = '22/12/2026';
    inv.header.responsable = 'Luis Talero';
    inv.quantities.veg_aguacate = '4 und';

    await saveInventory(inv);
    await setActiveInventoryId('inv-1');

    const loaded = await getInventoryById('inv-1');
    expect(loaded).toBeDefined();
    expect(loaded?.quantities.veg_aguacate).toBe('4 und');
    expect(await getActiveInventoryId()).toBe('inv-1');

    const list = await listInventories();
    expect(list).toHaveLength(1);

    await deleteInventory('inv-1');
    expect(await getInventoryById('inv-1')).toBeUndefined();
    expect(await getActiveInventoryId()).toBeNull();
  });

  it('reutiliza cantidades de un inventario anterior solo mediante acción explícita', () => {
    const prev = createEmptyInventoryRecord('inv-prev');
    prev.header.fecha = '21/12/2026';
    prev.header.horaInicio = '10:00';
    prev.header.responsable = 'Luis Talero';
    prev.quantities.veg_aguacate = '5 und';
    prev.observations = 'Observación vieja';
    prev.supplierChecks.prov_mv_tomate = true;

    const reused = createInventoryFromPrevious(prev, 'inv-new', {
      reuseQuantities: true,
      reusePortions: false,
    });

    expect(reused.id).toBe('inv-new');
    expect(reused.header.fecha).toBe('');
    expect(reused.header.horaInicio).toBe('');
    expect(reused.header.responsable).toBe('Luis Talero');
    expect(reused.quantities.veg_aguacate).toBe('5 und');
    expect(reused.observations).toBe('');
    expect(reused.supplierChecks.prov_mv_tomate).toBe(false);
  });

  it('exporta e importa copias de seguridad en JSON', async () => {
    const inv = createEmptyInventoryRecord('inv-backup');
    inv.quantities.beb_agua_p600 = '8 und';
    await saveInventory(inv);

    const backup = await exportInventoriesBackup();
    expect(backup.inventories).toHaveLength(1);

    await deleteInventory('inv-backup');
    expect(await listInventories()).toHaveLength(0);

    const imported = await importInventoriesBackup(backup);
    expect(imported).toBe(1);

    const restored = await getInventoryById('inv-backup');
    expect(restored?.quantities.beb_agua_p600).toBe('8 und');
  });
});
