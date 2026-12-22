import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  createEmptyInventoryRecord,
  INVENTORY_SCHEMA_VERSION,
} from '../data/inventorySchema';
import type { InventoryBackupPayload, InventoryRecord } from '../types/inventory';

export const DB_NAME = 'andariego-inventario-db';
export const DB_VERSION = 1;
const ACTIVE_INVENTORY_META_KEY = 'activeInventoryId';

export type ConflictResolutionStrategy = 'skip' | 'duplicate';

export interface BackupImportAnalysis {
  payload: InventoryBackupPayload;
  totalCount: number;
  newIds: string[];
  duplicateIds: string[];
}

export interface BackupImportResult {
  importedNew: number;
  importedAsCopy: number;
  skippedConflicts: number;
}

interface InventoryDBSchema extends DBSchema {
  inventories: {
    key: string;
    value: InventoryRecord;
    indexes: {
      'by-updatedAt': string;
      'by-status': string;
    };
  };
  appMeta: {
    key: string;
    value: {
      key: string;
      value: string | null;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<InventoryDBSchema>> | null = null;

export function resetDbConnectionForTests(): void {
  dbPromise = null;
}

export function getInventoryDb(): Promise<IDBPDatabase<InventoryDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<InventoryDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('inventories')) {
          const store = db.createObjectStore('inventories', { keyPath: 'id' });
          store.createIndex('by-updatedAt', 'updatedAt');
          store.createIndex('by-status', 'status');
        }
        if (!db.objectStoreNames.contains('appMeta')) {
          db.createObjectStore('appMeta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveInventory(
  record: InventoryRecord,
): Promise<InventoryRecord> {
  const db = await getInventoryDb();
  const updated: InventoryRecord = {
    ...record,
    updatedAt: new Date().toISOString(),
  };
  await db.put('inventories', updated);
  return updated;
}

export async function getInventoryById(
  id: string,
): Promise<InventoryRecord | undefined> {
  const db = await getInventoryDb();
  return db.get('inventories', id);
}

export async function listInventories(): Promise<InventoryRecord[]> {
  const db = await getInventoryDb();
  const all = await db.getAllFromIndex('inventories', 'by-updatedAt');
  return all.reverse();
}

export async function deleteInventory(id: string): Promise<void> {
  const db = await getInventoryDb();
  await db.delete('inventories', id);
  const activeId = await getActiveInventoryId();
  if (activeId === id) {
    await setActiveInventoryId(null);
  }
}

export async function setActiveInventoryId(id: string | null): Promise<void> {
  const db = await getInventoryDb();
  await db.put('appMeta', { key: ACTIVE_INVENTORY_META_KEY, value: id });
}

export async function getActiveInventoryId(): Promise<string | null> {
  const db = await getInventoryDb();
  const entry = await db.get('appMeta', ACTIVE_INVENTORY_META_KEY);
  return entry?.value ?? null;
}

/**
 * Crea un nuevo inventario reutilizando explícitamente las cantidades (y opcionalmente porciones)
 * de un registro anterior, sin arrastrar fechas, horas, observaciones ni marcas de OBLIGATORIO COMPRAR.
 */
export function createInventoryFromPrevious(
  source: InventoryRecord,
  newId: string,
  options: { reuseQuantities?: boolean; reusePortions?: boolean } = {
    reuseQuantities: true,
    reusePortions: false,
  },
): InventoryRecord {
  const base = createEmptyInventoryRecord(newId);
  base.header.sede = source.header.sede;
  base.header.responsable = source.header.responsable;

  if (options.reuseQuantities !== false) {
    for (const key of Object.keys(base.quantities)) {
      if (key in source.quantities) {
        base.quantities[key] = source.quantities[key];
      }
    }
  }

  if (options.reusePortions) {
    for (const key of Object.keys(base.portions)) {
      if (key in source.portions) {
        base.portions[key] = { ...source.portions[key] };
      }
    }
  }

  return base;
}

export async function exportInventoriesBackup(): Promise<InventoryBackupPayload> {
  const inventories = await listInventories();
  return {
    schemaVersion: INVENTORY_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    inventories,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateInventoryRecord(raw: unknown, index: number): InventoryRecord {
  if (!isPlainObject(raw)) {
    throw new Error(`El registro #${index + 1} no tiene un formato válido.`);
  }

  if (typeof raw.id !== 'string' || raw.id.trim().length === 0) {
    throw new Error(`El registro #${index + 1} no tiene un identificador válido.`);
  }

  if (raw.status !== 'draft' && raw.status !== 'completed') {
    throw new Error(
      `El registro "${raw.id}" tiene un estado inválido.`,
    );
  }

  if (typeof raw.createdAt !== 'string' || typeof raw.updatedAt !== 'string') {
    throw new Error(
      `El registro "${raw.id}" no contiene fechas de auditoría válidas.`,
    );
  }

  if (!isPlainObject(raw.header)) {
    throw new Error(`El registro "${raw.id}" no tiene encabezado válido.`);
  }

  const headerFields = [
    'sede',
    'fecha',
    'horaInicio',
    'horaCierre',
    'responsable',
  ] as const;
  for (const field of headerFields) {
    if (typeof raw.header[field] !== 'string') {
      throw new Error(
        `El campo "${field}" del encabezado en "${raw.id}" es inválido.`,
      );
    }
  }

  if (!isPlainObject(raw.quantities)) {
    throw new Error(`El registro "${raw.id}" no tiene cantidades válidas.`);
  }
  for (const val of Object.values(raw.quantities)) {
    if (typeof val !== 'string') {
      throw new Error(
        `El registro "${raw.id}" contiene una cantidad no textual.`,
      );
    }
  }

  if (!isPlainObject(raw.portions)) {
    throw new Error(`El registro "${raw.id}" no tiene porciones válidas.`);
  }
  for (const val of Object.values(raw.portions)) {
    if (
      !isPlainObject(val) ||
      typeof val.gramaje !== 'string' ||
      typeof val.porciones !== 'string'
    ) {
      throw new Error(
        `El registro "${raw.id}" contiene porciones con formato inválido.`,
      );
    }
  }

  if (typeof raw.observations !== 'string') {
    throw new Error(`El registro "${raw.id}" tiene observaciones inválidas.`);
  }

  if (!isPlainObject(raw.supplierChecks)) {
    throw new Error(
      `El registro "${raw.id}" no tiene selecciones de OBLIGATORIO COMPRAR válidas.`,
    );
  }
  for (const val of Object.values(raw.supplierChecks)) {
    if (typeof val !== 'boolean') {
      throw new Error(
        `El registro "${raw.id}" contiene una casilla de proveedor inválida.`,
      );
    }
  }

  if (!Array.isArray(raw.extraSupplierRows)) {
    throw new Error(
      `El registro "${raw.id}" no tiene filas adicionales válidas.`,
    );
  }
  for (const row of raw.extraSupplierRows) {
    if (
      !isPlainObject(row) ||
      typeof row.id !== 'string' ||
      typeof row.name !== 'string' ||
      typeof row.checked !== 'boolean'
    ) {
      throw new Error(
        `El registro "${raw.id}" contiene una fila adicional inválida.`,
      );
    }
  }

  return raw as unknown as InventoryRecord;
}

export function validateBackupPayload(raw: unknown): InventoryBackupPayload {
  if (!isPlainObject(raw)) {
    throw new Error('El archivo no contiene un objeto JSON válido.');
  }

  if (typeof raw.schemaVersion !== 'number') {
    throw new Error('El respaldo no indica la versión del esquema.');
  }

  if (raw.schemaVersion !== INVENTORY_SCHEMA_VERSION) {
    throw new Error(
      `Versión de respaldo no compatible (${raw.schemaVersion}). Se esperaba la versión ${INVENTORY_SCHEMA_VERSION}.`,
    );
  }

  if (!Array.isArray(raw.inventories)) {
    throw new Error('El respaldo no contiene una lista de inventarios.');
  }

  const seenIds = new Set<string>();
  const validatedRecords: InventoryRecord[] = raw.inventories.map(
    (item, idx) => {
      const record = validateInventoryRecord(item, idx);
      if (seenIds.has(record.id)) {
        throw new Error(
          `El archivo contiene identificadores duplicados internos ("${record.id}").`,
        );
      }
      seenIds.add(record.id);
      return record;
    },
  );

  return {
    schemaVersion: raw.schemaVersion,
    exportedAt:
      typeof raw.exportedAt === 'string'
        ? raw.exportedAt
        : new Date().toISOString(),
    inventories: validatedRecords,
  };
}

export function parseBackupJson(jsonText: string): InventoryBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('El archivo seleccionado no es un JSON válido.');
  }
  return validateBackupPayload(parsed);
}

export async function analyzeBackupImport(
  rawPayload: unknown,
): Promise<BackupImportAnalysis> {
  const payload = validateBackupPayload(rawPayload);
  const db = await getInventoryDb();
  const existingKeys = new Set(await db.getAllKeys('inventories'));

  const newIds: string[] = [];
  const duplicateIds: string[] = [];

  for (const record of payload.inventories) {
    if (existingKeys.has(record.id)) {
      duplicateIds.push(record.id);
    } else {
      newIds.push(record.id);
    }
  }

  return {
    payload,
    totalCount: payload.inventories.length,
    newIds,
    duplicateIds,
  };
}

function createUniqueCopyId(
  originalId: string,
  takenIds: Set<string>,
): string {
  let attempt = 1;
  let candidate = `${originalId}_copia_${attempt}`;
  while (takenIds.has(candidate)) {
    attempt += 1;
    candidate = `${originalId}_copia_${attempt}`;
  }
  takenIds.add(candidate);
  return candidate;
}

/**
 * Importa registros de respaldo en una única transacción de IndexedDB.
 * Nunca sobrescribe inventarios existentes: ante duplicados, omite ('skip')
 * o crea una copia con un identificador nuevo ('duplicate').
 * Si ocurre un error durante la validación o escritura, la transacción se aborta
 * sin dejar importaciones parciales.
 */
export async function importInventoriesWithResolution(
  rawPayload: unknown,
  strategy: ConflictResolutionStrategy = 'skip',
): Promise<BackupImportResult> {
  const payload = validateBackupPayload(rawPayload);
  const db = await getInventoryDb();
  const tx = db.transaction('inventories', 'readwrite');

  try {
    const existingKeys = new Set<string>(
      (await tx.store.getAllKeys()) as string[],
    );

    let importedNew = 0;
    let importedAsCopy = 0;
    let skippedConflicts = 0;

    for (const record of payload.inventories) {
      const exists = existingKeys.has(record.id);

      if (!exists) {
        await tx.store.add(record);
        existingKeys.add(record.id);
        importedNew += 1;
      } else if (strategy === 'duplicate') {
        const newId = createUniqueCopyId(record.id, existingKeys);
        const cloned: InventoryRecord = {
          ...record,
          id: newId,
        };
        await tx.store.add(cloned);
        importedAsCopy += 1;
      } else {
        skippedConflicts += 1;
      }
    }

    await tx.done;
    return { importedNew, importedAsCopy, skippedConflicts };
  } catch (error) {
    try {
      tx.abort();
    } catch {
      // La transacción ya pudo haberse abortado automáticamente
    }
    throw error;
  }
}

export async function importInventoriesBackup(
  payload: InventoryBackupPayload,
): Promise<number> {
  const result = await importInventoriesWithResolution(payload, 'skip');
  return result.importedNew + result.importedAsCopy;
}
