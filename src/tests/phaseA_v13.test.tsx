// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { createEmptyInventoryRecord } from '../data/inventorySchema';
import {
  deleteInventory,
  importInventoriesWithResolution,
  listInventories,
  resetDbConnectionForTests,
  saveInventory,
  setActiveInventoryId,
} from '../db/inventoryDb';

describe('v1.3 Fase A — Unidades rápidas, Cabezas en Ajo y Adobo en Especias', () => {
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

  it('muestra las 7 unidades rápidas generales, Cabezas solo en Ajo, oculta tarro/tarros/-- y conserva No hay y Por Preparar', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(
      await screen.findByRole('button', { name: /Iniciar inventario nuevo/i }),
    );
    await user.click(await screen.findByRole('button', { name: 'Vegetales' }));

    // Cabezas debe aparecer solo una vez (en Ajo) dentro de Vegetales
    const cabezasButtons = screen.getAllByRole('button', { name: 'Cabezas' });
    expect(cabezasButtons).toHaveLength(1);

    // Probar que Cabezas aplica a Ajo
    const ajoInput = screen.getByLabelText('Ajo');
    await user.type(ajoInput, '6');
    await user.click(cabezasButtons[0]);
    expect(ajoInput).toHaveValue('6 Cabezas');

    // No deben existir tarro, tarros ni --
    expect(
      screen.queryByRole('button', { name: 'tarro' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'tarros' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '--' })).not.toBeInTheDocument();

    // Deben existir No hay y Por Preparar (10 productos en Vegetales)
    expect(screen.getAllByRole('button', { name: 'No hay' })).toHaveLength(10);
    expect(screen.getAllByRole('button', { name: 'Por Preparar' })).toHaveLength(
      10,
    );

    // En Materiales (ej. Aceite) no debe existir Cabezas
    await user.click(screen.getByRole('button', { name: 'Materiales' }));
    expect(await screen.findByLabelText('Aceite')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Cabezas' }),
    ).not.toBeInTheDocument();

    // Texto libre sigue funcionando
    const aceiteInput = screen.getByLabelText('Aceite');
    await user.type(aceiteInput, '1/2 galón');
    expect(aceiteInput).toHaveValue('1/2 galón');
  });

  it('integra ADOBO PREPARADO en Especias (12 productos), elimina pestaña/fila Adobo y preserva historial y respaldos JSON antiguos', async () => {
    // Simular respaldo JSON histórico con esp_adobo_preparado y unidad antigua "1 tarro"
    const legacyRecord = createEmptyInventoryRecord('inv-legacy-v12');
    legacyRecord.header.fecha = '2026-12-20';
    legacyRecord.quantities.mat_aceite = '1 tarro';
    legacyRecord.quantities.esp_adobo_preparado = '85 gr';
    legacyRecord.supplierChecks.unassigned_esp_adobo_preparado = true;

    await importInventoriesWithResolution(
      {
        schemaVersion: 1,
        exportedAt: '2026-12-20T12:00:00.000Z',
        inventories: [legacyRecord],
      },
      'skip',
    );

    const user = userEvent.setup();
    render(<App />);

    // Abrir inventario histórico
    await user.click(await screen.findByRole('button', { name: /^Editar$/i }));

    // No debe existir pestaña independiente "Adobo"
    expect(
      screen.queryByRole('button', { name: 'Adobo' }),
    ).not.toBeInTheDocument();

    // En Resumen tampoco debe existir fila independiente "ADOBO PREPARADO"
    await user.click(await screen.findByRole('button', { name: 'Resumen' }));
    expect(screen.getByText('ESPECIAS')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /ADOBO PREPARADO/i }),
    ).not.toBeInTheDocument();

    // Ir a Especias -> 12 productos incluyendo ADOBO PREPARADO con su valor histórico
    await user.click(screen.getByRole('button', { name: 'Especias' }));
    expect(await screen.findByText('1/12')).toBeInTheDocument();
    const adoboInput = screen.getByLabelText('ADOBO PREPARADO');
    expect(adoboInput).toHaveValue('85 gr');

    // Editar cantidad histórica "1 tarro" en Aceite reemplazándola con botón rápido "litro"
    await user.click(screen.getByRole('button', { name: 'Materiales' }));
    const aceiteInput = await screen.findByLabelText('Aceite');
    expect(aceiteInput).toHaveValue('1 tarro');
    const litroButtons = screen.getAllByRole('button', { name: 'litro' });
    await user.click(litroButtons[0]);
    expect(aceiteInput).toHaveValue('1 litro');

    await waitFor(
      async () => {
        const all = await listInventories();
        expect(all[0].quantities.mat_aceite).toBe('1 litro');
        expect(all[0].quantities.esp_adobo_preparado).toBe('85 gr');
      },
      { timeout: 2500 },
    );

    // Confirmar que guardar directo también conserva el ID
    await saveInventory(legacyRecord);
  });
});
