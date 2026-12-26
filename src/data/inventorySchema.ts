import type {
  CategorySchema,
  ExtraSupplierRow,
  InventoryRecord,
  PortionSchemaItem,
  PortionValue,
  ProductSchemaItem,
  SupplierGroupSchema,
} from '../types/inventory';

export const INVENTORY_SCHEMA_VERSION = 1;
export const DEFAULT_SEDE = 'ANDARIEGO PRINCIPAL';
export const EXTRA_SUPPLIER_ROWS_COUNT = 4;

/**
 * Unidades y estados rápidos sugeridos para agilizar la captura móvil.
 * No representan valores predeterminados; son atajos opcionales de teclado.
 */
export const QUICK_UNITS = [
  'und',
  'gr',
  'kg',
  'litro',
  'litros',
  'paquete',
  'paquetes',
] as const;

export const AJO_PRODUCT_ID = 'veg_ajo';
export const AJO_EXTRA_UNIT = 'Cabezas';
export const ENVASE_PRODUCT_IDS = [
  'mat_salsa_soya',
  'mat_salsa_chipotle',
] as const;
export const ENVASE_EXTRA_UNIT = 'envase';

/**
 * Unidades heredadas o especiales que pueden ser reemplazadas
 * limpiamente al editar cantidades existentes.
 */
export const LEGACY_REPLACEABLE_UNITS = [
  'tarro',
  'tarros',
  'Cabezas',
  'envase',
] as const;

export function getQuickUnitsForProduct(productId: string): string[] {
  if (productId === AJO_PRODUCT_ID) {
    return [...QUICK_UNITS, AJO_EXTRA_UNIT];
  }
  if ((ENVASE_PRODUCT_IDS as readonly string[]).includes(productId)) {
    return [...QUICK_UNITS, ENVASE_EXTRA_UNIT];
  }
  return [...QUICK_UNITS];
}

export const QUICK_STATES = ['No hay', 'Por Preparar'] as const;
export const LEGACY_QUICK_STATES = ['--'] as const;

export const INVENTORY_CATEGORIES: CategorySchema[] = [
  {
    id: 'vegetales',
    titleLeft: 'VEGETALES',
    titleRight: 'VEGETALES',
    sheetSpan: '1',
    items: [
      { id: 'veg_aguacate', name: 'Aguacate', sheet: 1, order: 1 },
      { id: 'veg_ajo', name: 'Ajo', sheet: 1, order: 2 },
      { id: 'veg_cebolla', name: 'Cebolla', sheet: 1, order: 3 },
      { id: 'veg_cilantro', name: 'Cilantro', sheet: 1, order: 4 },
      { id: 'veg_corozo', name: 'Corozo', sheet: 1, order: 5 },
      { id: 'veg_limon', name: 'Limón', sheet: 1, order: 6 },
      { id: 'veg_maracuya_f', name: 'Maracuyá (F)', sheet: 1, order: 7 },
      { id: 'veg_pimenton', name: 'Pimentón', sheet: 1, order: 8 },
      { id: 'veg_tamarindo', name: 'Tamarindo', sheet: 1, order: 9 },
      { id: 'veg_tomate', name: 'Tomate', sheet: 1, order: 10 },
    ],
  },
  {
    id: 'desechables',
    titleLeft: 'LISTA DE DESECHABLES',
    titleRight: 'DESECHABLES',
    sheetSpan: '1',
    items: [
      { id: 'des_bolsa_10kg', name: 'Bolsa 10kg', sheet: 1, order: 1 },
      { id: 'des_bolsa_basura', name: 'Bolsa de Basura', sheet: 1, order: 2 },
      { id: 'des_bolsa_hielo', name: 'Bolsa de Hielo', sheet: 1, order: 3 },
      { id: 'des_bolsa_papelera', name: 'Bolsa de Papelera', sheet: 1, order: 4 },
      { id: 'des_bolsa_basura_grande', name: 'Bolsa de Basura Grande', sheet: 1, order: 5 },
      { id: 'des_contenedor_24oz', name: 'Contenedor 24oz', sheet: 1, order: 6 },
      { id: 'des_contenedor_3oz', name: 'Contenedor 3oz', sheet: 1, order: 7 },
      { id: 'des_contenedor_20oz', name: 'Contenedor 20oz', sheet: 1, order: 8 },
      { id: 'des_j1', name: 'J1', sheet: 1, order: 9 },
      { id: 'des_papel_absorbente', name: 'Papel Absorbente', sheet: 1, order: 10 },
      { id: 'des_servilletas', name: 'Servilletas', sheet: 1, order: 11 },
      { id: 'des_stickers', name: 'Stickers', sheet: 1, order: 12 },
      { id: 'des_vaso_9oz', name: 'Vaso 9oz', sheet: 1, order: 13 },
      { id: 'des_ziploc_6x9', name: 'Ziploc 6x9', sheet: 1, order: 14 },
      { id: 'des_ziploc_maracuya', name: 'Ziploc Maracuyá', sheet: 1, order: 15 },
    ],
  },
  {
    id: 'chiles',
    titleLeft: 'CHILES',
    titleRight: 'CHILES',
    sheetSpan: '1',
    items: [
      { id: 'chi_ancho', name: 'Ancho', sheet: 1, order: 1 },
      { id: 'chi_arbol', name: 'Árbol', sheet: 1, order: 2 },
      { id: 'chi_chipotle', name: 'Chipotle', sheet: 1, order: 3 },
      { id: 'chi_guajillo', name: 'Guajillo', sheet: 1, order: 4 },
    ],
  },
  {
    id: 'materiales',
    titleLeft: 'LISTA DE MATERIALES',
    titleRight: 'LISTA DE MATERIALES',
    sheetSpan: '1',
    items: [
      { id: 'mat_aceite', name: 'Aceite', sheet: 1, order: 1 },
      { id: 'mat_azucar', name: 'Azúcar', sheet: 1, order: 2 },
      { id: 'mat_arroz', name: 'Arroz', sheet: 1, order: 3 },
      { id: 'mat_burrito', name: 'Burrito', sheet: 1, order: 4 },
      { id: 'mat_birriamen', name: 'Birriamen', sheet: 1, order: 5 },
      { id: 'mat_guantes_latex', name: 'Guantes de Látex', sheet: 1, order: 6 },
      { id: 'mat_crema_leche', name: 'Crema de Leche', sheet: 1, order: 7 },
      { id: 'mat_nachos', name: 'Nachos', sheet: 1, order: 8 },
      { id: 'mat_mayonesa', name: 'Mayonesa', sheet: 1, order: 9 },
      { id: 'mat_pan_torta', name: 'Pan de Torta', sheet: 1, order: 10 },
      { id: 'mat_panceta_cerdo', name: 'Panceta de Cerdo', sheet: 1, order: 11 },
      { id: 'mat_sal', name: 'Sal', sheet: 1, order: 12 },
      { id: 'mat_queso_mozzarella', name: 'Queso Mozzarella', sheet: 1, order: 13 },
      { id: 'mat_salsa_maracuya', name: 'Salsa de Maracuyá', sheet: 1, order: 14 },
      { id: 'mat_salsa_chipotle', name: 'Salsa Chipotle', sheet: 1, order: 15 },
      { id: 'mat_salsa_soya', name: 'Salsa de Soya', sheet: 1, order: 16 },
      { id: 'mat_salsa_picante', name: 'Salsa Picante', sheet: 1, order: 17 },
      { id: 'mat_tapabocas', name: 'Tapabocas', sheet: 1, order: 18 },
      { id: 'mat_tortilla', name: 'Tortilla', sheet: 1, order: 19 },
      { id: 'mat_vinagre', name: 'Vinagre', sheet: 1, order: 20 },
      { id: 'mat_tocineta', name: 'Tocineta', sheet: 1, order: 21 },
    ],
  },
  {
    id: 'implementos_cocina',
    titleLeft: 'IMPLEMENTOS DE COCINA',
    titleRight: 'IMPLEMENTOS DE COCINA',
    sheetSpan: '1',
    items: [
      { id: 'coc_cuchara', name: 'Cuchara', sheet: 1, order: 1 },
      { id: 'coc_jarra_jugo', name: 'Jarra de Jugo', sheet: 1, order: 2 },
      { id: 'coc_plato_llano', name: 'Plato Llano', sheet: 1, order: 3 },
      { id: 'coc_plato_pequeno', name: 'Plato Pequeño', sheet: 1, order: 4 },
      { id: 'coc_plato_hondo', name: 'Plato Hondo', sheet: 1, order: 5 },
      { id: 'coc_tenedor', name: 'Tenedor', sheet: 1, order: 6 },
    ],
  },
  {
    id: 'bebidas',
    titleLeft: 'BEBIDAS',
    titleRight: 'BEBIDAS',
    sheetSpan: '1',
    items: [
      { id: 'beb_agua_manzana', name: 'Agua de Manzana', sheet: 1, order: 1 },
      { id: 'beb_agua_maracuya', name: 'Agua de Maracuyá', sheet: 1, order: 2 },
      { id: 'beb_agua_p600', name: 'Agua P600', sheet: 1, order: 3 },
      { id: 'beb_coca_cola_1_5lt', name: 'Coca Cola 1,5LT', sheet: 1, order: 4 },
      { id: 'beb_coca_cola_p400', name: 'Coca Cola P400', sheet: 1, order: 5 },
      { id: 'beb_coca_cola_zero_p400', name: 'Coca Cola Zero P400', sheet: 1, order: 6 },
      { id: 'beb_coca_cola_1_5lt_zero', name: 'Coca Cola 1,5LT Zero', sheet: 1, order: 7 },
      { id: 'beb_schweppes_ginger', name: 'Schweppes Ginger', sheet: 1, order: 8 },
      { id: 'beb_corozo', name: 'Corozo', sheet: 1, order: 9 },
      { id: 'beb_kola_roman', name: 'Kola Roman', sheet: 1, order: 10 },
      { id: 'beb_sprite_p400', name: 'Sprite P400', sheet: 1, order: 11 },
      { id: 'beb_quattro', name: 'Quattro', sheet: 1, order: 12 },
      { id: 'beb_maracuya', name: 'Maracuyá', sheet: 1, order: 13 },
      { id: 'beb_tamarindo', name: 'Tamarindo', sheet: 1, order: 14 },
      { id: 'beb_schweppes_soda', name: 'Schweppes Soda', sheet: 1, order: 15 },
    ],
  },
  {
    id: 'implementos_aseo',
    titleLeft: 'IMPLEMENTOS DE ASEO',
    titleRight: 'IMPLEMENTOS DE ASEO',
    sheetSpan: '1',
    items: [
      { id: 'ase_ambientador', name: 'Ambientador', sheet: 1, order: 1 },
      { id: 'ase_cloro', name: 'Cloro', sheet: 1, order: 2 },
      { id: 'ase_desengrasante', name: 'Desengrasante', sheet: 1, order: 3 },
      { id: 'ase_esponja', name: 'Esponja', sheet: 1, order: 4 },
      { id: 'ase_fab', name: 'Fab', sheet: 1, order: 5 },
      { id: 'ase_fabuloso', name: 'Fabuloso', sheet: 1, order: 6 },
      { id: 'ase_papel_higienico', name: 'Papel Higiénico', sheet: 1, order: 7 },
      { id: 'ase_trapos', name: 'Trapos', sheet: 1, order: 8 },
      { id: 'ase_varsol', name: 'Varsol', sheet: 1, order: 9 },
      { id: 'ase_jabon_bano', name: 'Jabón Baño', sheet: 1, order: 10 },
    ],
  },
  {
    id: 'especias',
    titleLeft: 'ESPECIAS',
    titleRight: 'ESPECIAS',
    sheetSpan: '1-2',
    items: [
      { id: 'esp_ajo_polvo', name: 'Ajo en Polvo', sheet: 1, order: 1 },
      { id: 'esp_canela', name: 'Canela', sheet: 1, order: 2 },
      { id: 'esp_clavo_olor', name: 'Clavo de Olor', sheet: 1, order: 3 },
      { id: 'esp_comino', name: 'Comino', sheet: 1, order: 4 },
      { id: 'esp_laurel', name: 'Laurel', sheet: 2, order: 5 },
      { id: 'esp_oregano', name: 'Orégano', sheet: 2, order: 6 },
      { id: 'esp_paprika', name: 'Paprika', sheet: 2, order: 7 },
      { id: 'esp_pimienta_molida', name: 'Pimienta Molida', sheet: 2, order: 8 },
      { id: 'esp_pimienta_olor', name: 'Pimienta de Olor', sheet: 2, order: 9 },
      { id: 'esp_pimienta_picante', name: 'Pimienta Picante', sheet: 2, order: 10 },
      { id: 'esp_tomillo', name: 'Tomillo', sheet: 2, order: 11 },
      { id: 'esp_adobo_preparado', name: 'ADOBO PREPARADO', sheet: 2, order: 12 },
    ],
  },
];

export const SPECIAL_FULL_ROW_ITEM: ProductSchemaItem = {
  id: 'esp_adobo_preparado',
  name: 'ADOBO PREPARADO',
  sheet: 2,
  order: 12,
};

export const PORTION_ITEMS: PortionSchemaItem[] = [
  { id: 'por_birria', name: 'BIRRIA', order: 1 },
  { id: 'por_chicharron', name: 'CHICHARRÓN', order: 2 },
  { id: 'por_lomo_cerdo', name: 'LOMO DE CERDO', order: 3 },
  { id: 'por_pollo', name: 'POLLO', order: 4 },
];

export const SUPPLIER_GROUPS: SupplierGroupSchema[] = [
  {
    id: 'prov_coca_cola',
    name: 'COCA COLA COMPANY',
    column: 'left',
    order: 1,
    items: [
      { id: 'prov_cc_coca_1_5lt', name: 'Coca Cola 1.5 LT', order: 1 },
      { id: 'prov_cc_coca_pet_400', name: 'Coca Cola Pet 400ml', order: 2 },
      { id: 'prov_cc_kola_roman_pet_400', name: 'Kola Roman Pet 400ml', order: 3 },
      { id: 'prov_cc_quattro_pet_400', name: 'Quattro Pet 400ml', order: 4 },
    ],
  },
  {
    id: 'prov_desechables_cesar',
    name: 'DESECHABLES DEL CESAR',
    column: 'left',
    order: 2,
    items: [
      { id: 'prov_dc_bolsa_10kg', name: 'Bolsa 10 kg', order: 1 },
      { id: 'prov_dc_contenedor_24oz', name: 'Contenedor 24 onzas', order: 2 },
      { id: 'prov_dc_j1', name: 'J1', order: 3 },
      { id: 'prov_dc_papel_parafinado', name: 'Papel Parafinado completo', order: 4 },
    ],
  },
  {
    id: 'prov_mercado_valledupar',
    name: 'MERCADO PÚBLICO DE VALLEDUPAR',
    column: 'left',
    order: 3,
    items: [
      { id: 'prov_mv_aguacate', name: 'Aguacate', order: 1 },
      { id: 'prov_mv_cebolla', name: 'Cebolla', order: 2 },
      { id: 'prov_mv_cilantro', name: 'Cilantro', order: 3 },
      { id: 'prov_mv_corozo', name: 'Corozo', order: 4 },
      { id: 'prov_mv_costilla_res', name: 'Costilla de Res', order: 5 },
      { id: 'prov_mv_limon', name: 'Limón', order: 6 },
      { id: 'prov_mv_maracuya', name: 'Maracuyá', order: 7 },
      { id: 'prov_mv_pecho_res', name: 'Pecho de Res', order: 8 },
      { id: 'prov_mv_pechuga_pollo', name: 'Pechuga de Pollo', order: 9 },
      { id: 'prov_mv_pimenton', name: 'Pimentón', order: 10 },
      { id: 'prov_mv_tamarindo', name: 'Tamarindo', order: 11 },
      { id: 'prov_mv_tomate', name: 'Tomate', order: 12 },
    ],
  },
  {
    id: 'prov_hierbas_especias',
    name: 'HIERBAS Y ESPECIAS',
    column: 'left',
    order: 4,
    items: [
      { id: 'prov_he_ajo', name: 'Ajo', order: 1 },
      { id: 'prov_he_ajo_polvo', name: 'Ajo en Polvo', order: 2 },
      { id: 'prov_he_canela', name: 'Canela', order: 3 },
      { id: 'prov_he_chile_ancho', name: 'Chile Ancho', order: 4 },
      { id: 'prov_he_chile_chipotle', name: 'Chile Chipotle', order: 5 },
      { id: 'prov_he_chile_arbol', name: 'Chile de Árbol', order: 6 },
      { id: 'prov_he_chile_guajillo', name: 'Chile Guajillo', order: 7 },
      { id: 'prov_he_clavo_olor', name: 'Clavo de Olor', order: 8 },
      { id: 'prov_he_comino', name: 'Comino', order: 9 },
      { id: 'prov_he_laurel', name: 'Laurel', order: 10 },
      { id: 'prov_he_oregano', name: 'Orégano', order: 11 },
      { id: 'prov_he_paprika', name: 'Paprika', order: 12 },
      { id: 'prov_he_pimienta_olor', name: 'Pimienta de Olor', order: 13 },
      { id: 'prov_he_pimienta_molida', name: 'Pimienta Molida', order: 14 },
      { id: 'prov_he_pimienta_negra', name: 'Pimienta negra entera', order: 15 },
      { id: 'prov_he_tomillo', name: 'Tomillo', order: 16 },
    ],
  },
  {
    id: 'prov_avipolu',
    name: 'DISTRIBUCIONES - AVIPOLU',
    column: 'right',
    order: 1,
    items: [
      { id: 'prov_av_lomo_cerdo', name: 'Lomo de Cerdo', order: 1 },
      { id: 'prov_av_panceta_cerdo', name: 'Panceta de Cerdo', order: 2 },
      { id: 'prov_av_tocineta', name: 'Tocineta', order: 3 },
    ],
  },
  {
    id: 'prov_santana_ds',
    name: 'SANTANA DS',
    column: 'right',
    order: 2,
    items: [
      { id: 'prov_sd_mayonesa_espezza', name: 'Mayonesa Ultra Espezza', order: 1 },
      { id: 'prov_sd_jalapeno', name: 'Jalapeño', order: 2 },
      { id: 'prov_sd_pan_torta', name: 'Pan de Torta', order: 3 },
      { id: 'prov_sd_queso_mozzarella', name: 'Queso Mozzarella', order: 4 },
      { id: 'prov_sd_salsa_chipotle', name: 'Salsa Chipotle', order: 5 },
      { id: 'prov_sd_tortilla', name: 'Tortilla', order: 6 },
    ],
  },
  {
    id: 'prov_tiendas_d1',
    name: 'TIENDAS D1',
    column: 'right',
    order: 3,
    items: [
      { id: 'prov_d1_aceite', name: 'Aceite', order: 1 },
      { id: 'prov_d1_azucar', name: 'Azúcar', order: 2 },
      { id: 'prov_d1_bolsa_nachos', name: 'Bolsa de Nachos', order: 3 },
      { id: 'prov_d1_crema_leche', name: 'Crema de Leche', order: 4 },
      { id: 'prov_d1_papel_absorbente', name: 'Papel Absorbente', order: 5 },
      { id: 'prov_d1_sal', name: 'Sal', order: 6 },
      { id: 'prov_d1_servilleta', name: 'Servilleta', order: 7 },
      { id: 'prov_d1_vinagre', name: 'Vinagre', order: 8 },
    ],
  },
];

export function getAllProductItems(): ProductSchemaItem[] {
  return INVENTORY_CATEGORIES.flatMap((category) => category.items);
}

export function createEmptyInventoryRecord(id: string): InventoryRecord {
  const now = new Date().toISOString();

  const quantities: Record<string, string> = {};
  for (const item of getAllProductItems()) {
    quantities[item.id] = '';
  }

  const portions: Record<string, PortionValue> = {};
  for (const portion of PORTION_ITEMS) {
    portions[portion.id] = { gramaje: '', porciones: '' };
  }

  const supplierChecks: Record<string, boolean> = {};
  for (const group of SUPPLIER_GROUPS) {
    for (const item of group.items) {
      supplierChecks[item.id] = false;
    }
  }

  const extraSupplierRows: ExtraSupplierRow[] = Array.from(
    { length: EXTRA_SUPPLIER_ROWS_COUNT },
    (_, index) => ({
      id: `prov_extra_${index + 1}`,
      name: '',
      checked: false,
    }),
  );

  return {
    id,
    createdAt: now,
    updatedAt: now,
    status: 'draft',
    header: {
      sede: DEFAULT_SEDE,
      fecha: '',
      horaInicio: '',
      horaCierre: '',
      responsable: '',
    },
    quantities,
    portions,
    observations: '',
    supplierChecks,
    extraSupplierRows,
  };
}
