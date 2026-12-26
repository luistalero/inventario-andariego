// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { createEmptyInventoryRecord } from '../data/inventorySchema';
import * as inventoryDb from '../db/inventoryDb';
import * as exportService from '../components/export/exportService';
import * as inventoryHelpers from '../utils/inventoryHelpers';

function createMockSheets(): exportService.GeneratedInventorySheets {
  return {
    sheet1: {
      sheetNumber: 1,
      filename: 'inventario_andariego_hoja_1.png',
      blob: new Blob(['s1'], { type: 'image/png' }),
      previewUrl: 'blob:sheet1-mock',
      width: 1654,
      height: 2339,
    },
    sheet2: {
      sheetNumber: 2,
      filename: 'inventario_andariego_hoja_2.png',
      blob: new Blob(['s2'], { type: 'image/png' }),
      previewUrl: 'blob:sheet2-mock',
      width: 1654,
      height: 2339,
    },
  };
}

describe('v1.3 Fase B — Finalización automática con hora de cierre y vista previa PNG', () => {
  beforeEach(async () => {
    window.scrollTo = vi.fn();
    inventoryDb.resetDbConnectionForTests();
    const existing = await inventoryDb.listInventories();
    for (const item of existing) {
      await inventoryDb.deleteInventory(item.id);
    }
    await inventoryDb.setActiveInventoryId(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  it('asigna hora de cierre HH:mm, persiste estado completed con datos recientes y abre ExportPreviewModal con el registro actualizado', async () => {
    vi.spyOn(inventoryHelpers, 'getCurrentTimeHHMM').mockReturnValue('21:47');
    const generateSpy = vi
      .spyOn(exportService, 'generateInventorySheets')
      .mockResolvedValue(createMockSheets());

    const user = userEvent.setup();
    render(<App />);

    await user.click(
      await screen.findByRole('button', { name: /Iniciar inventario nuevo/i }),
    );

    // Editar cantidad reciente en Vegetales (entra en autoguardado debounced)
    await user.click(await screen.findByRole('button', { name: 'Vegetales' }));
    await user.type(await screen.findByLabelText('Aguacate'), '9 und');

    // Ir inmediatamente a Resumen y pulsar Finalizar antes de que expire el debounce
    await user.click(screen.getByRole('button', { name: 'Resumen' }));
    await user.click(
      await screen.findByRole('button', {
        name: /Finalizar y marcar como completado/i,
      }),
    );

    // Debe abrirse automáticamente la vista previa PNG con ambas hojas
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(
      await screen.findByAltText('Vista previa inventario_andariego_hoja_1.png'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Hoja 2' }));
    expect(
      await screen.findByAltText('Vista previa inventario_andariego_hoja_2.png'),
    ).toBeInTheDocument();

    // Verificar que generateInventorySheets recibió el registro ya actualizado y persistido
    expect(generateSpy).toHaveBeenCalledTimes(1);
    const passedRecord = generateSpy.mock.calls[0][0];
    expect(passedRecord.status).toBe('completed');
    expect(passedRecord.header.horaCierre).toBe('21:47');
    expect(passedRecord.quantities.veg_aguacate).toBe('9 und');

    // Verificar persistencia atómica en IndexedDB
    const stored = await inventoryDb.listInventories();
    expect(stored).toHaveLength(1);
    expect(stored[0].status).toBe('completed');
    expect(stored[0].header.horaCierre).toBe('21:47');
    expect(stored[0].quantities.veg_aguacate).toBe('9 und');
  });

  it('evita doble finalización mientras el guardado está en curso, no abre vista previa antes de tiempo y libera el bloqueo al terminar', async () => {
    vi.spyOn(inventoryHelpers, 'getCurrentTimeHHMM').mockReturnValue('18:05');
    vi.spyOn(exportService, 'generateInventorySheets').mockResolvedValue(
      createMockSheets(),
    );

    const user = userEvent.setup();
    render(<App />);

    await user.click(
      await screen.findByRole('button', { name: /Iniciar inventario nuevo/i }),
    );
    await user.click(await screen.findByRole('button', { name: 'Resumen' }));

    let resolveSave!: (value: ReturnType<typeof createEmptyInventoryRecord>) => void;
    const controlledSavePromise = new Promise<
      ReturnType<typeof createEmptyInventoryRecord>
    >((resolve) => {
      resolveSave = resolve;
    });

    const saveSpy = vi
      .spyOn(inventoryDb, 'saveInventory')
      .mockImplementation(() => controlledSavePromise);

    const finishBtn = await screen.findByRole('button', {
      name: /Finalizar y marcar como completado/i,
    });

    // Primer clic: inicia la persistencia y mantiene la promesa pendiente
    await user.click(finishBtn);

    expect(saveSpy).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: /Finalizando\.\.\./i }),
    ).toBeDisabled();
    // La vista previa NO debe abrirse antes de terminar el guardado
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Segundo clic mientras el guardado sigue pendiente: no debe iniciar otra persistencia
    await user.click(screen.getByRole('button', { name: /Finalizando\.\.\./i }));
    expect(saveSpy).toHaveBeenCalledTimes(1);

    // Resolver el guardado en IndexedDB
    const persisted = saveSpy.mock.calls[0][0];
    resolveSave({ ...persisted, updatedAt: new Date().toISOString() });

    // Ahora sí debe abrirse la vista previa PNG
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(saveSpy).toHaveBeenCalledTimes(1);

    // Cerrar vista previa y verificar que el bloqueo se liberó (se puede reabrir y volver a finalizar)
    await user.click(screen.getByRole('button', { name: /Cerrar/i }));
    await user.click(
      await screen.findByRole('button', { name: /Reabrir como borrador/i }),
    );
    expect(saveSpy).toHaveBeenCalledTimes(2);
  });

  it('no abre la vista previa y muestra error si falla el guardado en IndexedDB', async () => {
    const existing = createEmptyInventoryRecord('inv-err-b');
    existing.header.fecha = '2026-12-23';
    await inventoryDb.saveInventory(existing);

    const generateSpy = vi
      .spyOn(exportService, 'generateInventorySheets')
      .mockResolvedValue(createMockSheets());

    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: /^Editar$/i }));
    await user.click(await screen.findByRole('button', { name: 'Resumen' }));

    vi.spyOn(inventoryDb, 'saveInventory').mockRejectedValueOnce(
      new Error('Fallo de escritura en IndexedDB'),
    );

    await user.click(
      await screen.findByRole('button', {
        name: /Finalizar y marcar como completado/i,
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /No se pudo guardar la finalización/i,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(generateSpy).not.toHaveBeenCalled();

    // El bloqueo debe haberse liberado tras el fallo para permitir reintentar
    const retryBtn = screen.getByRole('button', {
      name: /Finalizar y marcar como completado/i,
    });
    expect(retryBtn).toBeEnabled();
  });

  it('permite reabrir un inventario histórico completado, corregirlo y volver a finalizar actualizando la hora de cierre', async () => {
    const legacy = createEmptyInventoryRecord('inv-reopen-b');
    legacy.header.fecha = '2026-12-22';
    legacy.header.horaInicio = '09:00';
    legacy.header.horaCierre = '10:15';
    legacy.status = 'completed';
    legacy.quantities.veg_tomate = '3 kg';
    await inventoryDb.saveInventory(legacy);

    const timeSpy = vi
      .spyOn(inventoryHelpers, 'getCurrentTimeHHMM')
      .mockReturnValue('22:30');
    const generateSpy = vi
      .spyOn(exportService, 'generateInventorySheets')
      .mockResolvedValue(createMockSheets());

    const user = userEvent.setup();
    render(<App />);

    await user.click(
      await screen.findByRole('button', { name: /^Consultar$/i }),
    );
    await user.click(await screen.findByRole('button', { name: 'Resumen' }));

    // Reabrir como borrador
    await user.click(
      await screen.findByRole('button', { name: /Reabrir como borrador/i }),
    );

    // Volver a finalizar -> debe actualizar horaCierre a 22:30 y preservar datos
    await user.click(
      await screen.findByRole('button', {
        name: /Finalizar y marcar como completado/i,
      }),
    );

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(timeSpy).toHaveBeenCalled();
    expect(generateSpy).toHaveBeenCalledTimes(1);

    const passed = generateSpy.mock.calls[0][0];
    expect(passed.header.horaInicio).toBe('09:00');
    expect(passed.header.horaCierre).toBe('22:30');
    expect(passed.quantities.veg_tomate).toBe('3 kg');

    await waitFor(async () => {
      const updated = await inventoryDb.getInventoryById('inv-reopen-b');
      expect(updated?.status).toBe('completed');
      expect(updated?.header.horaCierre).toBe('22:30');
      expect(updated?.quantities.veg_tomate).toBe('3 kg');
    });
  });
});
