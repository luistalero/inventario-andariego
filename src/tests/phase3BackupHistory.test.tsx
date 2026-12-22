// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { createEmptyInventoryRecord } from '../data/inventorySchema';
import {
  analyzeBackupImport,
  deleteInventory,
  exportInventoriesBackup,
  importInventoriesWithResolution,
  listInventories,
  parseBackupJson,
  resetDbConnectionForTests,
  saveInventory,
  setActiveInventoryId,
} from '../db/inventoryDb';
import { getBackupFilename } from '../utils/inventoryHelpers';

describe('Fase 3 — Historial, eliminación y copias de seguridad', () => {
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
    cleanup();
  });

  it('consulta historial, abre/edita sin duplicar y elimina individualmente con confirmación protegiendo otros registros', async () => {
    const inv1 = createEmptyInventoryRecord('inv-hist-1');
    inv1.header.fecha = '2026-12-20';
    inv1.header.responsable = 'Ana';
    inv1.status = 'completed';
    inv1.quantities.veg_aguacate = '5 und';
    await saveInventory(inv1);

    const inv2 = createEmptyInventoryRecord('inv-hist-2');
    inv2.header.fecha = '2026-12-21';
    inv2.header.responsable = 'Luis';
    inv2.status = 'draft';
    inv2.quantities.veg_ajo = '10 Cabezas';
    await saveInventory(inv2);

    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('Historial (2)')).toBeInTheDocument();
    expect(screen.getByText('20/12/2026')).toBeInTheDocument();
    expect(screen.getByText('21/12/2026')).toBeInTheDocument();
    expect(screen.getByText('Completado')).toBeInTheDocument();
    expect(screen.getByText('Borrador')).toBeInTheDocument();

    // Abrir y editar el borrador existente sin duplicar
    const editButtons = screen.getAllByRole('button', { name: /^Editar$/i });
    await user.click(editButtons[0]);
    await user.click(await screen.findByRole('button', { name: 'Vegetales' }));
    const ajoInput = await screen.findByLabelText('Ajo');
    expect(ajoInput).toHaveValue('10 Cabezas');
    await user.clear(ajoInput);
    await user.type(ajoInput, '12 Cabezas');

    await user.click(screen.getByRole('button', { name: /Volver al inicio/i }));

    await waitFor(async () => {
      const all = await listInventories();
      expect(all).toHaveLength(2);
      const updated = all.find((r) => r.id === 'inv-hist-2');
      expect(updated?.quantities.veg_ajo).toBe('12 Cabezas');
    });

    // Eliminar inv1 con confirmación y verificar que inv2 queda intacto
    const deleteBtn = screen.getByRole('button', {
      name: 'Eliminar inventario del 20/12/2026',
    });
    await user.click(deleteBtn);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Eliminar$/i }));

    await waitFor(async () => {
      const all = await listInventories();
      expect(all).toHaveLength(1);
      expect(all[0].id).toBe('inv-hist-2');
    });

    expect(screen.getByText('Historial (1)')).toBeInTheDocument();
    expect(screen.queryByText('20/12/2026')).not.toBeInTheDocument();
    expect(screen.getByText('21/12/2026')).toBeInTheDocument();
  });

  it('exporta todos los datos conservando selecciones de OBLIGATORIO COMPRAR y nombre de archivo con fecha', async () => {
    const inv = createEmptyInventoryRecord('inv-exp-1');
    inv.header.fecha = '2026-12-22';
    inv.header.responsable = 'Luis Talero';
    inv.quantities.veg_tomate = '2 kg';
    inv.portions.por_birria = { gramaje: '- 0 -', porciones: '317 und' };
    inv.observations = 'Todo en orden';
    inv.supplierChecks.prov_mv_tomate = true;
    inv.supplierChecks.unassigned_mat_arroz = true;
    inv.extraSupplierRows[0] = {
      id: 'prov_extra_1',
      name: 'Vaso 20 oz',
      checked: true,
    };
    await saveInventory(inv);

    const backup = await exportInventoriesBackup();
    expect(backup.schemaVersion).toBe(1);
    expect(backup.inventories).toHaveLength(1);
    expect(backup.inventories[0].supplierChecks.prov_mv_tomate).toBe(true);
    expect(backup.inventories[0].supplierChecks.unassigned_mat_arroz).toBe(
      true,
    );
    expect(backup.inventories[0].extraSupplierRows[0].name).toBe('Vaso 20 oz');
    expect(getBackupFilename('2026-12-22')).toBe(
      'backup_andariego_2026-12-22.json',
    );
  });

  it('rechaza archivos inválidos y evita importaciones parciales ante errores', async () => {
    const existing = createEmptyInventoryRecord('inv-safe-1');
    existing.quantities.veg_cebolla = '3 kg';
    await saveInventory(existing);

    expect(() => parseBackupJson('no es json')).toThrow(/JSON válido/i);
    expect(() =>
      parseBackupJson(JSON.stringify({ schemaVersion: 99, inventories: [] })),
    ).toThrow(/Versión de respaldo no compatible/i);

    // Primer registro válido, segundo inválido -> no debe importar ninguno
    const validRecord = createEmptyInventoryRecord('inv-new-1');
    const partialBadPayload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      inventories: [validRecord, { id: 'inv-bad', status: 'invalid' }],
    };

    await expect(
      importInventoriesWithResolution(partialBadPayload, 'skip'),
    ).rejects.toThrow();

    const allAfterError = await listInventories();
    expect(allAfterError).toHaveLength(1);
    expect(allAfterError[0].id).toBe('inv-safe-1');
  });

  it('detecta identificadores duplicados y resuelve conflictos sin sobrescribir inventarios actuales, persistiendo tras recargar', async () => {
    const current = createEmptyInventoryRecord('inv-dup-1');
    current.header.fecha = '2026-12-22';
    current.quantities.veg_aguacate = 'ORIGINAL';
    await saveInventory(current);

    const incomingConflict = createEmptyInventoryRecord('inv-dup-1');
    incomingConflict.header.fecha = '2026-12-18';
    incomingConflict.quantities.veg_aguacate = 'DEL BACKUP';

    const incomingFresh = createEmptyInventoryRecord('inv-fresh-2');
    incomingFresh.header.fecha = '2026-12-19';
    incomingFresh.quantities.veg_ajo = '8 Cabezas';
    incomingFresh.supplierChecks.unassigned_ase_fab = true;

    const payload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      inventories: [incomingConflict, incomingFresh],
    };

    const analysis = await analyzeBackupImport(payload);
    expect(analysis.newIds).toEqual(['inv-fresh-2']);
    expect(analysis.duplicateIds).toEqual(['inv-dup-1']);

    // Estrategia 'skip': conserva original y agrega solo el nuevo
    const skipResult = await importInventoriesWithResolution(payload, 'skip');
    expect(skipResult).toEqual({
      importedNew: 1,
      importedAsCopy: 0,
      skippedConflicts: 1,
    });

    let all = await listInventories();
    expect(all).toHaveLength(2);
    expect(all.find((r) => r.id === 'inv-dup-1')?.quantities.veg_aguacate).toBe(
      'ORIGINAL',
    );

    // Estrategia 'duplicate': crea copia con nuevo ID y conserva original intacto
    const dupResult = await importInventoriesWithResolution(
      {
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        inventories: [incomingConflict],
      },
      'duplicate',
    );
    expect(dupResult.importedAsCopy).toBe(1);

    all = await listInventories();
    expect(all).toHaveLength(3);
    expect(all.find((r) => r.id === 'inv-dup-1')?.quantities.veg_aguacate).toBe(
      'ORIGINAL',
    );
    expect(
      all.some(
        (r) => r.id !== 'inv-dup-1' && r.quantities.veg_aguacate === 'DEL BACKUP',
      ),
    ).toBe(true);

    // Verificar persistencia en UI tras montar y desmontar
    const { unmount } = render(<App />);
    expect(await screen.findByText('Historial (3)')).toBeInTheDocument();
    unmount();

    render(<App />);
    expect(await screen.findByText('Historial (3)')).toBeInTheDocument();
  });

  it('permite importar desde la UI mostrando diálogo de conflicto y error claro ante archivo inválido', async () => {
    const existing = createEmptyInventoryRecord('inv-ui-1');
    existing.header.fecha = '2026-12-22';
    existing.quantities.veg_tomate = '1 kg';
    await saveInventory(existing);

    const user = userEvent.setup();
    render(<App />);

    await screen.findByText('Historial (1)');
    const fileInput = screen.getByLabelText(
      /Seleccionar archivo de copia de seguridad JSON/i,
    ) as HTMLInputElement;

    // 1. Archivo inválido muestra mensaje de error claro
    const badFile = new File(['{bad json'], 'malo.json', {
      type: 'application/json',
    });
    // jsdom File.text() polyfill si fuera necesario:
    if (typeof badFile.text !== 'function') {
      badFile.text = async () => '{bad json';
    }
    await user.upload(fileInput, badFile);
    expect(
      await screen.findByText(/El archivo seleccionado no es un JSON válido/i),
    ).toBeInTheDocument();

    // 2. Archivo válido con conflicto abre diálogo explícito
    const backup = await exportInventoriesBackup();
    const validFile = new File(
      [JSON.stringify(backup)],
      'backup_andariego_2026-12-22.json',
      { type: 'application/json' },
    );
    if (typeof validFile.text !== 'function') {
      validFile.text = async () => JSON.stringify(backup);
    }
    await user.upload(fileInput, validFile);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByText(/Se detectaron 1 identificadores repetidos/i),
    ).toBeInTheDocument();

    await user.click(
      screen.getByLabelText(/Importar repetidos como copias nuevas/i),
    );
    await user.click(screen.getByRole('button', { name: /^Importar$/i }));

    expect(await screen.findByText('Historial (2)')).toBeInTheDocument();
  });
});
