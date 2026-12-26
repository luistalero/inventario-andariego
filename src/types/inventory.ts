export type SheetNumber = 1 | 2;

export type InventoryStatus = 'draft' | 'completed';

export interface InventoryHeader {
  sede: string;
  fecha: string;
  horaInicio: string;
  horaCierre: string;
  responsable: string;
}

export interface ProductSchemaItem {
  id: string;
  name: string;
  sheet: SheetNumber;
  /** Orden dentro de la sección para respetar el flujo de las hojas físicas (izq -> der, arriba -> abajo). */
  order: number;
}

export interface CategorySchema {
  id: string;
  /** Título en la columna de productos (lado izquierdo de la hoja). */
  titleLeft: string;
  /** Título en la columna de cantidades (lado derecho de la hoja). */
  titleRight: string;
  /** Indica si la sección inicia en Hoja 1, Hoja 2 o se divide entre ambas. */
  sheetSpan: '1' | '2' | '1-2';
  items: ProductSchemaItem[];
}

export interface PortionSchemaItem {
  id: string;
  name: string;
  order: number;
}

export interface PortionValue {
  gramaje: string;
  porciones: string;
}

export interface SupplierProductSchemaItem {
  id: string;
  name: string;
  order: number;
}

export interface SupplierGroupSchema {
  id: string;
  /** Nombre exacto del proveedor en la etiqueta vertical de la Hoja 2. */
  name: string;
  column: 'left' | 'right';
  order: number;
  items: SupplierProductSchemaItem[];
}

export interface ExtraSupplierRow {
  id: string;
  name: string;
  checked: boolean;
}

export interface LiquidConversionSnapshot {
  productId: string;
  grams: number;
  density: number;
  milliliters: number;
}

export type LiquidDensitiesConfig = Record<string, number>;

export interface InventoryRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: InventoryStatus;
  header: InventoryHeader;
  /** Mapa productId -> valor de cantidad ingresado (ej. "4 und", "1 kg", "No hay", "--"). */
  quantities: Record<string, string>;
  /** Snapshots opcionales de conversión gr/kg -> ml por densidad aplicada en este inventario. */
  liquidConversions?: Record<string, LiquidConversionSnapshot>;
  /** Mapa portionId -> { gramaje, porciones }. */
  portions: Record<string, PortionValue>;
  observations: string;
  /** Mapa supplierItemId -> seleccionado (X). */
  supplierChecks: Record<string, boolean>;
  /** Las 4 filas adicionales editables al final del bloque derecho de proveedores. */
  extraSupplierRows: ExtraSupplierRow[];
}

export interface InventoryBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  inventories: InventoryRecord[];
}
