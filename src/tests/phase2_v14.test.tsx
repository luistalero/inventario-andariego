// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { renderSheet1Canvas } from '../components/export/renderSheet1';
import { renderSheet2Canvas } from '../components/export/renderSheet2';
import { createEmptyInventoryRecord } from '../data/inventorySchema';
import {
  deleteInventory,
  exportInventoriesBackup,
  getInventoryById,
  getLiquidDensities,
  importInventoriesWithResolution,
  listInventories,
  parseBackupJson,
  resetDbConnectionForTests,
  saveInventory,
  setActiveInventoryId,
  setLiquidDensities,
} from '../db/inventoryDb';

describe('v1.4 Fase 2 — Persistencia de densidades, acumulación, historial y PNG', () => {
  beforeEach(async () => {
    window.scrollTo = vi.fn();
    resetDbConnectionForTests();
    const existing = await listInventories();
    for (const item of existing) {
      await deleteInventory(item.id);
    }
    await setActiveInventoryId(null);
    await setLiquidDensities({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  it('inicia sin densidades, valida errores, persiste tras recargar y permite eliminar con Quitar', async () => {
    expect(await getLiquidDensities()).toEqual({});

    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await user.click(
      await screen.findByRole('button', { name: /Densidades \(gr → ml\)/i }),
    );
    expect(screen.getAllByText('Sin densidad configurada')).toHaveLength(5);

    const aceiteDensityInput = screen.getByLabelText('Aceite');
    await user.type(aceiteDensityInput, '0');
    const saveButtons = screen.getAllByRole('button', { name: 'Guardar' });
    await user.click(saveButtons[0]);
    expect(screen.getByRole('alert')).toHaveTextContent(/mayor que cero/i);

    await user.clear(aceiteDensityInput);
    await user.type(aceiteDensityInput, '0.92');
    await user.click(saveButtons[0]);
    expect(
      await screen.findByText(/Densidad de Aceite guardada/i),
    ).toBeInTheDocument();

    // Simular recarga completa y verificar que la densidad persiste en IndexedDB
    unmount();
    render(<App />);

    await user.click(
      await screen.findByRole('button', { name: /Densidades \(gr → ml\)/i }),
    );
    expect(screen.getByLabelText('Aceite')).toHaveValue('0.92');
    expect(screen.getByText('0.92 g/ml')).toBeInTheDocument();

    // Eliminar densidad con Quitar
    await user.click(
      screen.getByRole('button', { name: 'Quitar densidad de Aceite' }),
    );
    expect(
      await screen.findByText(/Densidad de Aceite eliminada/i),
    ).toBeInTheDocument();
    expect(await getLiquidDensities()).toEqual({});
  });

  it('recalcula volumen total al acumular gramos con el botón +', async () => {
    await setLiquidDensities({ mat_aceite: 0.92 });

    const inv = createEmptyInventoryRecord('inv-v14-calc-1');
    inv.header.fecha = '2026-12-26';
    await saveInventory(inv);

    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: /^Editar$/i }));
    await user.click(await screen.findByRole('button', { name: 'Materiales' }));

    const aceiteInput = await screen.findByLabelText('Aceite');
    await user.type(aceiteInput, '200 gr');
    expect(
      await screen.findByLabelText('Conversión de Aceite'),
    ).toHaveTextContent(/217\.39 ml/);

    await user.click(
      screen.getByRole('button', { name: 'Sumar cantidad a Aceite' }),
    );
    await user.type(screen.getByLabelText('Cantidad adicional'), '250');
    await user.click(screen.getByRole('button', { name: 'Confirmar suma' }));

    expect(aceiteInput).toHaveValue('450 gr');
    expect(screen.getByLabelText('Conversión de Aceite')).toHaveTextContent(
      /489\.13 ml/,
    );

    await waitFor(
      async () => {
        const saved = await getInventoryById('inv-v14-calc-1');
        expect(saved?.liquidConversions?.mat_aceite?.milliliters).toBe(
          489.1304,
        );
      },
      { timeout: 2500 },
    );
  });

  it('convierte kg -> ml y elimina snapshot al cambiar de masa a litros', async () => {
    await setLiquidDensities({ mat_vinagre: 1.05 });

    const inv = createEmptyInventoryRecord('inv-v14-calc-2');
    inv.header.fecha = '2026-12-26';
    await saveInventory(inv);

    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: /^Editar$/i }));
    await user.click(await screen.findByRole('button', { name: 'Materiales' }));

    const vinagreInput = await screen.findByLabelText('Vinagre');
    await user.type(vinagreInput, '1.5 kg');
    expect(
      await screen.findByLabelText('Conversión de Vinagre'),
    ).toHaveTextContent(/1428\.57 ml/);

    await user.clear(vinagreInput);
    await user.type(vinagreInput, '2 litros');
    expect(
      screen.queryByLabelText('Conversión de Vinagre'),
    ).not.toBeInTheDocument();

    await waitFor(
      async () => {
        const saved = await getInventoryById('inv-v14-calc-2');
        expect(saved?.liquidConversions?.mat_vinagre).toBeUndefined();
      },
      { timeout: 2500 },
    );
  });

  it('actualiza inmediatamente el borrador activo al configurar, modificar o quitar densidad sin alterar históricos completados', async () => {
    // Histórico completado con densidad 0.90
    const completedInv = createEmptyInventoryRecord('inv-hist-locked');
    completedInv.header.fecha = '2026-12-20';
    completedInv.status = 'completed';
    completedInv.quantities.mat_aceite = '450 gr';
    completedInv.liquidConversions = {
      mat_aceite: {
        productId: 'mat_aceite',
        grams: 450,
        density: 0.9,
        milliliters: 500,
      },
    };
    await saveInventory(completedInv);

    // Borrador activo con 450 gr de Aceite y sin densidad configurada aún
    const draftInv = createEmptyInventoryRecord('inv-draft-live');
    draftInv.header.fecha = '2026-12-26';
    draftInv.quantities.mat_aceite = '450 gr';
    await saveInventory(draftInv);
    await setActiveInventoryId('inv-draft-live');

    const user = userEvent.setup();
    render(<App />);

    // 1. Configurar densidad 0.92 para Aceite desde Home
    await user.click(
      await screen.findByRole('button', { name: /Densidades \(gr → ml\)/i }),
    );
    await user.type(screen.getByLabelText('Aceite'), '0.92');
    await user.click(screen.getAllByRole('button', { name: 'Guardar' })[0]);
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));

    // Al volver al borrador activo, debe mostrar inmediatamente 489.13 ml sin editar la cantidad
    await user.click(
      screen.getByRole('button', { name: /Continuar último inventario/i }),
    );
    await user.click(await screen.findByRole('button', { name: 'Materiales' }));
    expect(
      await screen.findByLabelText('Conversión de Aceite'),
    ).toHaveTextContent(/489\.13 ml/);

    // 2. Volver a Inicio, modificar densidad a 0.9 -> borrador activo se actualiza a 500 ml
    await user.click(screen.getByRole('button', { name: /Volver al inicio/i }));
    await user.click(
      await screen.findByRole('button', { name: /Densidades \(gr → ml\)/i }),
    );
    const aceiteDensityInput = screen.getByLabelText('Aceite');
    await user.clear(aceiteDensityInput);
    await user.type(aceiteDensityInput, '0.9');
    await user.click(screen.getAllByRole('button', { name: 'Guardar' })[0]);
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));

    await user.click(
      screen.getByRole('button', { name: /Continuar último inventario/i }),
    );
    await user.click(await screen.findByRole('button', { name: 'Materiales' }));
    expect(
      await screen.findByLabelText('Conversión de Aceite'),
    ).toHaveTextContent(/500 ml/);

    // 3. Quitar densidad -> el borrador elimina el snapshot, mientras el histórico completado permanece intacto
    await user.click(screen.getByRole('button', { name: /Volver al inicio/i }));
    await user.click(
      await screen.findByRole('button', { name: /Densidades \(gr → ml\)/i }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Quitar densidad de Aceite' }),
    );
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));

    const updatedDraft = await getInventoryById('inv-draft-live');
    expect(updatedDraft?.liquidConversions).toBeUndefined();

    const untouchedCompleted = await getInventoryById('inv-hist-locked');
    expect(untouchedCompleted?.liquidConversions?.mat_aceite).toEqual({
      productId: 'mat_aceite',
      grams: 450,
      density: 0.9,
      milliliters: 500,
    });
  });

  it('conserva snapshot histórico al cambiar densidad posteriormente y exporta/importa respaldos v1.3 y v1.4', async () => {
    const oldInv = createEmptyInventoryRecord('inv-hist-snap');
    oldInv.header.fecha = '2026-12-25';
    oldInv.status = 'completed';
    oldInv.quantities.mat_aceite = '450 gr';
    oldInv.liquidConversions = {
      mat_aceite: {
        productId: 'mat_aceite',
        grams: 450,
        density: 0.92,
        milliliters: 489.1304,
      },
    };
    await saveInventory(oldInv);

    const v13Inv = createEmptyInventoryRecord('inv-v13-compat');
    v13Inv.header.fecha = '2026-12-20';
    v13Inv.quantities.mat_vinagre = '300 gr';
    delete v13Inv.liquidConversions;

    const parsedV13 = parseBackupJson(
      JSON.stringify({
        schemaVersion: 1,
        exportedAt: '2026-12-20T12:00:00.000Z',
        inventories: [v13Inv],
      }),
    );
    await importInventoriesWithResolution(parsedV13, 'skip');

    await setLiquidDensities({ mat_aceite: 0.95 });
    const backup = await exportInventoriesBackup();
    const restoredOld = backup.inventories.find((i) => i.id === 'inv-hist-snap');
    expect(restoredOld?.liquidConversions?.mat_aceite.density).toBe(0.92);
    expect(restoredOld?.liquidConversions?.mat_aceite.milliliters).toBe(
      489.1304,
    );

    const badSnap = createEmptyInventoryRecord('inv-bad-snap');
    badSnap.liquidConversions = {
      mat_aceite: {
        productId: 'mat_aceite',
        grams: 450,
        density: 0,
        milliliters: 0,
      },
    };
    await expect(
      importInventoriesWithResolution(
        {
          schemaVersion: 1,
          exportedAt: new Date().toISOString(),
          inventories: [badSnap],
        },
        'skip',
      ),
    ).rejects.toThrow(/densidad inválida/i);
  });

  it('imprime "450 gr / 489 ml" en Hoja 1 PNG y mantiene dimensiones 1654×2339 en Hoja 1 y Hoja 2 sin regresiones', async () => {
    const drawnTexts: string[] = [];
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
        fillText: vi.fn((t: string) => drawnTexts.push(t)),
      } as unknown as CanvasRenderingContext2D;
    }) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    try {
      const inv = createEmptyInventoryRecord('inv-png-conv');
      inv.quantities.mat_aceite = '450 gr';
      inv.quantities.mat_vinagre = '300 gr';
      inv.liquidConversions = {
        mat_aceite: {
          productId: 'mat_aceite',
          grams: 450,
          density: 0.92,
          milliliters: 489.1304,
        },
      };

      const canvas1 = await renderSheet1Canvas(inv);
      expect(canvas1.width).toBe(1654);
      expect(canvas1.height).toBe(2339);
      expect(drawnTexts).toContain('450 gr / 489 ml');
      expect(drawnTexts).toContain('300 gr');

      const canvas2 = await renderSheet2Canvas(inv);
      expect(canvas2.width).toBe(1654);
      expect(canvas2.height).toBe(2339);
    } finally {
      HTMLCanvasElement.prototype.getContext = originalGetContext;
    }
  });
});
