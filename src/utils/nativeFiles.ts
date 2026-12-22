import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export function isNativeAndroidApp(): boolean {
  return Capacitor.isNativePlatform();
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('No se pudo convertir la imagen a Base64.'));
        return;
      }
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => {
      reject(new Error('Error al leer los datos de la imagen.'));
    };
    reader.readAsDataURL(blob);
  });
}

export async function writeBinaryFileForShare(
  filename: string,
  blob: Blob,
): Promise<string> {
  const base64Data = await blobToBase64(blob);
  const result = await Filesystem.writeFile({
    path: filename,
    data: base64Data,
    directory: Directory.Cache,
  });
  return result.uri;
}

export async function saveBinaryFileToDocuments(
  filename: string,
  blob: Blob,
): Promise<string> {
  const base64Data = await blobToBase64(blob);
  try {
    const result = await Filesystem.writeFile({
      path: `InventarioAndariego/${filename}`,
      data: base64Data,
      directory: Directory.Documents,
      recursive: true,
    });
    return result.uri;
  } catch {
    // Fallback seguro a caché + menú de compartir si Documents está restringido
    const cacheUri = await writeBinaryFileForShare(filename, blob);
    await Share.share({
      title: filename,
      files: [cacheUri],
      dialogTitle: 'Guardar imagen PNG',
    });
    return cacheUri;
  }
}

export async function saveAndShareJsonBackupNative(
  filename: string,
  jsonContent: string,
): Promise<string> {
  // Guardar copia en Documents/InventarioAndariego y en Cache para compartir
  try {
    await Filesystem.writeFile({
      path: `InventarioAndariego/${filename}`,
      data: jsonContent,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    });
  } catch {
    // Continuar con caché + Share si Documents no está disponible
  }

  const cacheResult = await Filesystem.writeFile({
    path: filename,
    data: jsonContent,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });

  await Share.share({
    title: 'Copia de seguridad - Inventario Andariego',
    text: `Respaldo ${filename}`,
    files: [cacheResult.uri],
    dialogTitle: 'Guardar o compartir copia de seguridad',
  });

  return cacheResult.uri;
}
