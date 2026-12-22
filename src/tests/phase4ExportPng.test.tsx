// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import {
  EXPORT_TEMPLATES_CONFIG,
} from '../components/export/exportConfig';
import {
  canShareFilesInBrowser,
  downloadSheetPng,
  generateInventorySheets,
  shareInventorySheets,
} from '../components/export/exportService';
import { renderSheet1Canvas } from '../components/export/renderSheet1';
import { renderSheet2Canvas } from '../components/export/renderSheet2';
import {
  INVENTORY_CATEGORIES,
  PORTION_ITEMS,
  SPECIAL_FULL_ROW_ITEM,
  SUPPLIER_GROUPS,
  createEmptyInventoryRecord,
} from '../data/inventorySchema';
import {
  UNASSIGNED_GROUP_NAME,
  getAllPurchaseChecklistGroups,
} from '../data/supplierCatalog';
import {
  deleteInventory,
  listInventories,
  resetDbConnectionForTests,
  saveInventory,
  setActiveInventoryId,
} from '../db/inventoryDb';

interface RecordedCanvasOp {
  texts: Array<{ text: string; x: number; y: number; font: string }>;
  crossStrokes: number;
}

function installCanvas2DMock() {
  const opsByCanvas = new WeakMap<HTMLCanvasElement, RecordedCanvasOp>();

  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const originalToBlob = HTMLCanvasElement.prototype.toBlob;

  HTMLCanvasElement.prototype.getContext = vi.fn(function (
    this: HTMLCanvasElement,
    contextId: string,
  ) {
    if (contextId !== '2d') return null;

    const recorded: RecordedCanvasOp = { texts: [], crossStrokes: 0 };
    opsByCanvas.set(this, recorded);

    let currentFont = '16px sans-serif';
    let moveCount = 0;

    const ctxMock = {
      fillStyle: '#000000',
      strokeStyle: '#000000',
      lineWidth: 1,
      lineCap: 'butt',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      get font() {
        return currentFont;
      },
      set font(val: string) {
        currentFont = val;
      },
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      beginPath: vi.fn(() => {
        moveCount = 0;
      }),
      moveTo: vi.fn(() => {
        moveCount += 1;
      }),
      lineTo: vi.fn(() => {
        if (moveCount >= 2) {
          recorded.crossStrokes += 1;
        }
      }),
      stroke: vi.fn(),
      measureText: vi.fn((text: string) => {
        const sizeMatch = /(\d+)px/.exec(currentFont);
        const size = sizeMatch ? Number(sizeMatch[1]) : 16;
        return { width: text.length * size * 0.55 };
      }),
      fillText: vi.fn((text: string, x: number, y: number) => {
        recorded.texts.push({ text, x, y, font: currentFont });
      }),
    };

    return ctxMock as unknown as CanvasRenderingContext2D;
  }) as unknown as typeof HTMLCanvasElement.prototype.getContext;

  HTMLCanvasElement.prototype.toBlob = vi.fn(function (
    this: HTMLCanvasElement,
    callback: BlobCallback,
    type?: string,
  ) {
    callback(new Blob([`png-${this.width}x${this.height}`], { type: type ?? 'image/png' }));
  });

  return {
    getOps: (canvas: HTMLCanvasElement) => opsByCanvas.get(canvas),
    restore: () => {
      HTMLCanvasElement.prototype.getContext = originalGetContext;
      HTMLCanvasElement.prototype.toBlob = originalToBlob;
    },
  };
}

describe('Fase 4 — Generación, descarga y compartición de las dos hojas PNG', () => {
  let canvasMock: ReturnType<typeof installCanvas2DMock>;

  beforeEach(async () => {
    canvasMock = installCanvas2DMock();
    window.scrollTo = vi.fn();
    URL.createObjectURL = vi.fn(() => 'blob:mock-png-url');
    URL.revokeObjectURL = vi.fn();
    resetDbConnectionForTests();
    const existing = await listInventories();
    for (const item of existing) {
      await deleteInventory(item.id);
    }
    await setActiveInventoryId(null);
  });

  afterEach(() => {
    canvasMock.restore();
    vi.restoreAllMocks();
    cleanup();
  });

  it('genera dos PNG independientes con resolución exacta 1654×2339 y nombres oficiales', async () => {
    const record = createEmptyInventoryRecord('inv-res-1');
    const sheets = await generateInventorySheets(record);

    expect(sheets.sheet1.sheetNumber).toBe(1);
    expect(sheets.sheet1.width).toBe(1654);
    expect(sheets.sheet1.height).toBe(2339);
    expect(sheets.sheet1.filename).toBe('inventario_andariego_hoja_1.png');
    expect(sheets.sheet1.blob.type).toBe('image/png');

    expect(sheets.sheet2.sheetNumber).toBe(2);
    expect(sheets.sheet2.width).toBe(1654);
    expect(sheets.sheet2.height).toBe(2339);
    expect(sheets.sheet2.filename).toBe('inventario_andariego_hoja_2.png');
    expect(sheets.sheet2.blob.type).toBe('image/png');
  });

  it('incluye todos los campos del encabezado, categorías, productos de Hoja 1 y mantiene vacíos sin valores inventados', async () => {
    const record = createEmptyInventoryRecord('inv-h1-1');
    record.header.sede = 'ANDARIEGO PRINCIPAL';
    record.header.fecha = '2026-12-22';
    record.header.horaInicio = '10:30';
    record.header.responsable = 'Luis Talero';
    record.header.horaCierre = '';
    record.quantities.veg_aguacate = '4 und';
    record.quantities.veg_corozo = 'No hay';
    record.quantities.coc_cuchara = '--';
    record.quantities.beb_maracuya = 'Por Preparar';

    const canvas1 = await renderSheet1Canvas(record);
    const ops1 = canvasMock.getOps(canvas1);
    expect(ops1).toBeDefined();

    const drawnTexts = ops1!.texts.map((t) => t.text);

    // Encabezado
    expect(drawnTexts).toContain('SEDE');
    expect(drawnTexts).toContain('ANDARIEGO PRINCIPAL');
    expect(drawnTexts).toContain('FECHA');
    expect(drawnTexts).toContain('22/12/2026');
    expect(drawnTexts).toContain('HORA DE INICIO');
    expect(drawnTexts).toContain('10:30');
    expect(drawnTexts).toContain('A CARGO DE:');
    expect(drawnTexts).toContain('Luis Talero');
    expect(drawnTexts).toContain('HORA DE CIERRE');

    // Todas las categorías y productos de Hoja 1
    for (const cat of INVENTORY_CATEGORIES) {
      const sheet1Items = cat.items.filter((i) => i.sheet === 1);
      if (sheet1Items.length > 0) {
        expect(drawnTexts).toContain(cat.titleLeft);
        for (const item of sheet1Items) {
          expect(drawnTexts).toContain(item.name);
        }
      }
    }

    // Valores reales y estados
    expect(drawnTexts).toContain('4 und');
    expect(drawnTexts).toContain('No hay');
    expect(drawnTexts).toContain('--');
    expect(drawnTexts).toContain('Por Preparar');

    // Campos vacíos no deben inventar "Sin fecha" ni valores por defecto
    expect(drawnTexts).not.toContain('Sin fecha');
  });

  it('incluye en Hoja 2 especias, adobo, porciones, observaciones, los 100 productos de OBLIGATORIO COMPRAR, 4 filas extra y X solo en marcados', async () => {
    const record = createEmptyInventoryRecord('inv-h2-1');
    record.quantities.esp_laurel = '44 gr';
    record.quantities[SPECIAL_FULL_ROW_ITEM.id] = '78 gr';
    record.portions.por_birria = { gramaje: '- 0 -', porciones: '317 und' };
    record.portions.por_chicharron = { gramaje: '1300 gr', porciones: '- 0 -' };
    record.observations =
      'Texto de prueba para observaciones que debe ajustarse correctamente dentro de los cuatro renglones disponibles sin salirse de los bordes.';

    // Marcar exactamente 3 casillas (2 del catálogo + 1 adicional)
    record.supplierChecks.prov_mv_tomate = true;
    record.supplierChecks.unassigned_mat_arroz = true;
    record.extraSupplierRows[0] = {
      id: 'prov_extra_1',
      name: 'Vaso 20 oz',
      checked: true,
    };

    const canvas2 = await renderSheet2Canvas(record);
    const ops2 = canvasMock.getOps(canvas2);
    expect(ops2).toBeDefined();

    const drawnTexts = ops2!.texts.map((t) => t.text);

    // Especias continuación + Adobo + Porciones
    const especiasSheet2 =
      INVENTORY_CATEGORIES.find((c) => c.id === 'especias')?.items.filter(
        (i) => i.sheet === 2,
      ) ?? [];
    for (const item of especiasSheet2) {
      expect(drawnTexts).toContain(item.name);
    }
    expect(drawnTexts).toContain('ADOBO PREPARADO');
    expect(drawnTexts).toContain('78 gr');
    for (const portion of PORTION_ITEMS) {
      expect(drawnTexts).toContain(portion.name);
    }
    expect(drawnTexts).toContain('317 und');
    expect(drawnTexts).toContain('1300 gr');

    // Encabezado OBLIGATORIO COMPRAR y los 7 proveedores + SIN PROVEEDOR ASIGNADO
    expect(
      drawnTexts.some((t) => t.includes('OBLIGATORIO COMPRAR')),
    ).toBe(true);
    for (const group of SUPPLIER_GROUPS) {
      expect(drawnTexts).toContain(group.name);
    }
    expect(drawnTexts).toContain(UNASSIGNED_GROUP_NAME);

    // Verificar los 100 productos únicos de compra en el renderizado
    const allGroups = getAllPurchaseChecklistGroups();
    const allNames = allGroups.flatMap((g) => g.items.map((i) => i.name));
    expect(allNames).toHaveLength(100);
    for (const name of allNames) {
      expect(drawnTexts).toContain(name);
    }

    // Fila adicional
    expect(drawnTexts).toContain('Vaso 20 oz');

    // Exactamente 3 cruces (X) dibujadas
    expect(ops2!.crossStrokes).toBe(3);

    // Todos los textos dibujados deben permanecer dentro de los límites del Canvas
    for (const item of ops2!.texts) {
      expect(item.x).toBeGreaterThanOrEqual(0);
      expect(item.x).toBeLessThanOrEqual(EXPORT_TEMPLATES_CONFIG.sheetWidthPx);
      expect(item.y).toBeGreaterThanOrEqual(0);
      expect(item.y).toBeLessThanOrEqual(EXPORT_TEMPLATES_CONFIG.sheetHeightPx);
    }
  });

  it('ajusta textos largos sin desbordar las celdas de Hoja 1', async () => {
    const record = createEmptyInventoryRecord('inv-long-1');
    record.quantities.mat_burrito =
      '14 Paquetes - 6 unidades adicionales de reserva en bodega principal';

    const canvas1 = await renderSheet1Canvas(record);
    const ops1 = canvasMock.getOps(canvas1);
    const drawnEntry = ops1!.texts.find((t) =>
      t.text.startsWith('14 Paquetes'),
    );

    expect(drawnEntry).toBeDefined();
    // Debe haber reducido el tamaño de fuente desde 19px hasta <= 12px o recortado con elipsis
    const fontMatch = /(\d+)px/.exec(drawnEntry!.font);
    expect(Number(fontMatch?.[1])).toBeLessThanOrEqual(12);
  });

  it('descarga con los nombres correctos y verifica compatibilidad en compartición', async () => {
    const record = createEmptyInventoryRecord('inv-share-1');
    record.header.fecha = '2026-12-22';
    const sheets = await generateInventorySheets(record);

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    const createElSpy = vi.spyOn(document, 'createElement');

    downloadSheetPng(sheets.sheet1);
    downloadSheetPng(sheets.sheet2);

    expect(clickSpy).toHaveBeenCalledTimes(2);
    const anchors = createElSpy.mock.results
      .map((r) => r.value)
      .filter((el): el is HTMLAnchorElement => el instanceof HTMLAnchorElement);
    expect(anchors.map((a) => a.download)).toEqual([
      'inventario_andariego_hoja_1.png',
      'inventario_andariego_hoja_2.png',
    ]);

    // Compatibilidad cuando navigator.share no existe
    Object.defineProperty(navigator, 'share', {
      value: undefined,
      configurable: true,
    });
    expect(canShareFilesInBrowser([])).toBe(false);
    const unsupported = await shareInventorySheets(sheets, record);
    expect(unsupported.status).toBe('unsupported');

    // Compatibilidad cuando navigator.canShare y navigator.share existen
    const shareMock = vi.fn().mockResolvedValue(undefined);
    const canShareMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'share', {
      value: shareMock,
      configurable: true,
    });
    Object.defineProperty(navigator, 'canShare', {
      value: canShareMock,
      configurable: true,
    });

    const shared = await shareInventorySheets(sheets, record);
    expect(shared.status).toBe('shared');
    expect(canShareMock).toHaveBeenCalledTimes(1);
    expect(shareMock).toHaveBeenCalledTimes(1);
    const sharePayload = shareMock.mock.calls[0][0] as { files: File[] };
    expect(sharePayload.files).toHaveLength(2);
    expect(sharePayload.files.map((f) => f.name)).toEqual([
      'inventario_andariego_hoja_1.png',
      'inventario_andariego_hoja_2.png',
    ]);
  });

  it('maneja errores de generación de Canvas/Blob y permite abrir vista previa desde la UI', async () => {
    const inv = createEmptyInventoryRecord('inv-ui-export');
    inv.header.fecha = '2026-12-22';
    await saveInventory(inv);

    const user = userEvent.setup();
    render(<App />);

    const pngBtn = await screen.findByRole('button', {
      name: 'Generar PNG del 22/12/2026',
    });
    await user.click(pngBtn);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(
      await screen.findByAltText('Vista previa inventario_andariego_hoja_1.png'),
    ).toBeInTheDocument();

    // Cambiar a Hoja 2
    await user.click(screen.getByRole('tab', { name: 'Hoja 2' }));
    expect(
      await screen.findByAltText('Vista previa inventario_andariego_hoja_2.png'),
    ).toBeInTheDocument();

    // Cerrar y probar manejo de error cuando toBlob falla
    await user.click(screen.getByRole('button', { name: /Cerrar/i }));

    HTMLCanvasElement.prototype.toBlob = vi.fn((cb: BlobCallback) => cb(null));
    await user.click(pngBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /No se pudo generar el archivo PNG/i,
      );
    });
  });
});
