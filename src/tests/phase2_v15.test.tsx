// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import {
  cleanup,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExportPreviewModal } from '../components/export/ExportPreviewModal';
import * as exportService from '../components/export/exportService';
import { HomeScreen } from '../components/form/HomeScreen';
import { ProductCard } from '../components/form/ProductCard';
import { SaveStatusBadge } from '../components/form/SaveStatusBadge';
import { createEmptyInventoryRecord } from '../data/inventorySchema';

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createFakeGeneratedSheets(): exportService.GeneratedInventorySheets {
  const blob1 = new Blob(['png1'], { type: 'image/png' });
  const blob2 = new Blob(['png2'], { type: 'image/png' });
  return {
    sheet1: {
      sheetNumber: 1,
      filename: 'inventario_hoja_1.png',
      blob: blob1,
      previewUrl: 'blob:sheet1',
      width: 1654,
      height: 2339,
    },
    sheet2: {
      sheetNumber: 2,
      filename: 'inventario_hoja_2.png',
      blob: blob2,
      previewUrl: 'blob:sheet2',
      width: 1654,
      height: 2339,
    },
  };
}

describe('v1.5 Fase 2 — Estados de carga, feedback y microinteracciones', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  it('muestra skeleton y spinner al generar PNG y los oculta al terminar', async () => {
    const deferredGen =
      createDeferred<exportService.GeneratedInventorySheets>();
    vi.spyOn(exportService, 'generateInventorySheets').mockReturnValue(
      deferredGen.promise,
    );
    vi.spyOn(exportService, 'revokeGeneratedSheets').mockImplementation(
      () => {},
    );

    const record = createEmptyInventoryRecord('inv-v15-png-load');
    render(<ExportPreviewModal record={record} onClose={vi.fn()} />);

    expect(
      screen.getByText('Generando Hoja 1 y Hoja 2...'),
    ).toBeInTheDocument();
    expect(
      document.querySelector('.export-preview-frame--skeleton'),
    ).toBeInTheDocument();

    deferredGen.resolve(createFakeGeneratedSheets());

    expect(
      await screen.findByRole('button', {
        name: /Compartir ambas hojas \(WhatsApp\)/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Generando Hoja 1 y Hoja 2...'),
    ).not.toBeInTheDocument();
  });

  it('muestra estado Compartiendo... / Guardando..., evita duplicados y restaura botones tras error', async () => {
    const user = userEvent.setup();
    const sheets = createFakeGeneratedSheets();
    vi.spyOn(exportService, 'generateInventorySheets').mockResolvedValue(sheets);
    vi.spyOn(exportService, 'revokeGeneratedSheets').mockImplementation(
      () => {},
    );

    const deferredShare = createDeferred<exportService.ShareOutcome>();
    const shareSpy = vi
      .spyOn(exportService, 'shareInventorySheets')
      .mockReturnValue(deferredShare.promise);

    const record = createEmptyInventoryRecord('inv-v15-share');
    render(<ExportPreviewModal record={record} onClose={vi.fn()} />);

    const shareBtn = await screen.findByRole('button', {
      name: /Compartir ambas hojas \(WhatsApp\)/i,
    });
    const downloadOneBtn = screen.getByRole('button', {
      name: /Descargar Hoja 1/i,
    });

    await user.click(shareBtn);
    expect(
      screen.getByRole('button', { name: /Compartiendo\.\.\./i }),
    ).toBeDisabled();
    // Solo se deshabilita el botón de la operación activa
    expect(downloadOneBtn).toBeEnabled();
    expect(shareSpy).toHaveBeenCalledTimes(1);

    // Si falla el compartido, debe mostrar error y restaurar el botón vía finally
    deferredShare.reject(new Error('Error al compartir'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Error al compartir',
    );
    expect(
      screen.getByRole('button', {
        name: /Compartir ambas hojas \(WhatsApp\)/i,
      }),
    ).toBeEnabled();

    // Probar descarga individual con error y restauración
    const deferredDl = createDeferred<void>();
    vi.spyOn(exportService, 'downloadSheetPng').mockReturnValue(
      deferredDl.promise,
    );
    await user.click(downloadOneBtn);
    expect(
      screen.getByRole('button', { name: /Guardando\.\.\./i }),
    ).toBeDisabled();

    deferredDl.reject(new Error('Fallo de escritura'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Fallo de escritura',
    );
    expect(
      screen.getByRole('button', { name: /Descargar Hoja 1/i }),
    ).toBeEnabled();
  });

  it('evita ejecuciones duplicadas en respaldo JSON y restaura botones tras error', async () => {
    const user = userEvent.setup();
    const deferredBackup =
      createDeferred<ReturnType<typeof createEmptyInventoryRecord>[]>();
    const onExportBackup = vi.fn().mockImplementation(async () => {
      const inventories = await deferredBackup.promise;
      return {
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        inventories,
      };
    });

    render(
      <HomeScreen
        activeInventory={null}
        history={[]}
        liquidDensities={{}}
        saveStatus="idle"
        lastSavedAt={null}
        onStartNew={vi.fn()}
        onContinueActive={vi.fn()}
        onOpenInventory={vi.fn()}
        onExportPng={vi.fn()}
        onReuseInventory={vi.fn()}
        onDeleteInventory={vi.fn().mockResolvedValue(undefined)}
        onSaveDensity={vi.fn().mockResolvedValue(undefined)}
        onExportBackup={onExportBackup}
        onInspectBackupText={vi.fn()}
        onExecuteBackupImport={vi.fn()}
      />,
    );

    const exportBtn = screen.getByRole('button', {
      name: /Exportar respaldo/i,
    });
    const importBtn = screen.getByRole('button', {
      name: /Importar respaldo/i,
    });

    await user.click(exportBtn);
    expect(
      screen.getByRole('button', { name: /Exportando\.\.\./i }),
    ).toBeDisabled();
    expect(importBtn).toBeDisabled();
    expect(onExportBackup).toHaveBeenCalledTimes(1);

    deferredBackup.reject(new Error('Fallo al exportar JSON'));

    expect(
      await screen.findByText('Fallo al exportar JSON'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Exportar respaldo/i }),
    ).toBeEnabled();
    expect(importBtn).toBeEnabled();
  });

  it('muestra indicadores visuales de autoguardado en SaveStatusBadge sin alterar textos', () => {
    const { rerender, container } = render(
      <SaveStatusBadge status="saving" lastSavedAt={null} />,
    );
    expect(screen.getByText('Guardando...')).toBeInTheDocument();
    expect(container.querySelector('.save-badge__dot')).toBeInTheDocument();

    rerender(
      <SaveStatusBadge
        status="saved"
        lastSavedAt="2026-12-26T12:00:00.000Z"
      />,
    );
    expect(screen.getByText(/Guardado/i)).toBeInTheDocument();
    expect(container.querySelector('.save-badge__check')).toBeInTheDocument();

    rerender(<SaveStatusBadge status="error" lastSavedAt={null} />);
    expect(screen.getByText('Error al guardar')).toBeInTheDocument();
  });

  it('aplica feedback visual breve al confirmar suma sin alterar el cálculo matemático', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <ProductCard
        item={{
          id: 'veg_tomate',
          name: 'Tomate',
          sheet: 1,
          order: 10,
        }}
        value="2 kg"
        onChange={onChange}
      />,
    );

    await user.click(
      screen.getByRole('button', { name: 'Sumar cantidad a Tomate' }),
    );
    await user.type(screen.getByLabelText('Cantidad adicional'), '500');
    const panel = screen.getByRole('region', {
      name: 'Agregar cantidad a Tomate',
    });
    const grBtn = panel.querySelector('button.chip-unit');
    await user.click(grBtn!);
    await user.click(screen.getByRole('button', { name: 'Confirmar suma' }));

    expect(onChange).toHaveBeenCalledWith('2.5 kg');
    const mainInput = screen.getByLabelText('Tomate');
    expect(mainInput).toHaveClass('input-control--summed');

    await waitFor(
      () => {
        expect(mainInput).not.toHaveClass('input-control--summed');
      },
      { timeout: 1200 },
    );
  });
});
