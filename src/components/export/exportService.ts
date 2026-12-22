import { Share } from '@capacitor/share';
import type { InventoryRecord } from '../../types/inventory';
import {
  isNativeAndroidApp,
  saveBinaryFileToDocuments,
  writeBinaryFileForShare,
} from '../../utils/nativeFiles';
import { EXPORT_TEMPLATES_CONFIG } from './exportConfig';
import { renderSheet1Canvas } from './renderSheet1';
import { renderSheet2Canvas } from './renderSheet2';

export interface GeneratedSheetImage {
  sheetNumber: 1 | 2;
  filename: string;
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
}

export interface GeneratedInventorySheets {
  sheet1: GeneratedSheetImage;
  sheet2: GeneratedSheetImage;
}

export type ShareOutcome =
  | { status: 'shared' }
  | { status: 'cancelled' }
  | { status: 'unsupported'; reason: string };

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== 'function') {
      reject(
        new Error('El navegador no soporta la exportación de imágenes PNG.'),
      );
      return;
    }

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('No se pudo generar el archivo PNG de la hoja.'));
          return;
        }
        resolve(blob);
      },
      'image/png',
      1,
    );
  });
}

export async function generateInventorySheets(
  record: InventoryRecord,
): Promise<GeneratedInventorySheets> {
  const [canvas1, canvas2] = await Promise.all([
    renderSheet1Canvas(record),
    renderSheet2Canvas(record),
  ]);

  const [blob1, blob2] = await Promise.all([
    canvasToPngBlob(canvas1),
    canvasToPngBlob(canvas2),
  ]);

  return {
    sheet1: {
      sheetNumber: 1,
      filename: EXPORT_TEMPLATES_CONFIG.sheet1Filename,
      blob: blob1,
      previewUrl: URL.createObjectURL(blob1),
      width: canvas1.width,
      height: canvas1.height,
    },
    sheet2: {
      sheetNumber: 2,
      filename: EXPORT_TEMPLATES_CONFIG.sheet2Filename,
      blob: blob2,
      previewUrl: URL.createObjectURL(blob2),
      width: canvas2.width,
      height: canvas2.height,
    },
  };
}

export function revokeGeneratedSheets(
  sheets: GeneratedInventorySheets | null,
): void {
  if (!sheets) return;
  URL.revokeObjectURL(sheets.sheet1.previewUrl);
  URL.revokeObjectURL(sheets.sheet2.previewUrl);
}

export async function downloadSheetPng(
  sheet: GeneratedSheetImage,
): Promise<void> {
  if (isNativeAndroidApp()) {
    await saveBinaryFileToDocuments(sheet.filename, sheet.blob);
    return;
  }

  const url = URL.createObjectURL(sheet.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sheet.filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function createPngShareFiles(sheets: GeneratedInventorySheets): File[] {
  return [
    new File([sheets.sheet1.blob], sheets.sheet1.filename, {
      type: 'image/png',
    }),
    new File([sheets.sheet2.blob], sheets.sheet2.filename, {
      type: 'image/png',
    }),
  ];
}

export function canShareFilesInBrowser(files: File[]): boolean {
  if (typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function') return false;

  if (typeof navigator.canShare === 'function') {
    try {
      return navigator.canShare({ files });
    } catch {
      return false;
    }
  }

  return true;
}

function isUserCancelledShareError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return true;
  }
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return msg.includes('cancel') || msg.includes('abort');
  }
  return false;
}

export async function shareInventorySheets(
  sheets: GeneratedInventorySheets,
  record: InventoryRecord,
): Promise<ShareOutcome> {
  if (isNativeAndroidApp()) {
    try {
      const [uri1, uri2] = await Promise.all([
        writeBinaryFileForShare(sheets.sheet1.filename, sheets.sheet1.blob),
        writeBinaryFileForShare(sheets.sheet2.filename, sheets.sheet2.blob),
      ]);

      await Share.share({
        title: `Inventario Andariego - ${record.header.sede || 'Sede'}`,
        text: `Inventario del ${record.header.fecha || 'día'} (${record.header.responsable || 'Sin responsable'})`,
        files: [uri1, uri2],
        dialogTitle: 'Enviar hojas de inventario',
      });
      return { status: 'shared' };
    } catch (error) {
      if (isUserCancelledShareError(error)) {
        return { status: 'cancelled' };
      }
      throw new Error(
        'No se pudo abrir el menú nativo para compartir. Intenta guardar cada hoja por separado.',
      );
    }
  }

  const files = createPngShareFiles(sheets);

  if (!canShareFilesInBrowser(files)) {
    return {
      status: 'unsupported',
      reason:
        'Este navegador o dispositivo no permite compartir múltiples archivos PNG directamente. Puedes descargar cada hoja por separado y enviarla por WhatsApp.',
    };
  }

  try {
    await navigator.share({
      title: `Inventario Andariego - ${record.header.sede || 'Sede'}`,
      text: `Inventario del ${record.header.fecha || 'día'} (${record.header.responsable || 'Sin responsable'})`,
      files,
    });
    return { status: 'shared' };
  } catch (error) {
    if (isUserCancelledShareError(error)) {
      return { status: 'cancelled' };
    }
    throw new Error(
      'No se pudo abrir el menú de compartir. Descarga ambas imágenes e envíalas manualmente.',
    );
  }
}
