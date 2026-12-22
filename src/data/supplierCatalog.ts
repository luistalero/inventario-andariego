import {
  SUPPLIER_GROUPS,
  getAllProductItems,
} from './inventorySchema';
import type { SupplierProductSchemaItem } from '../types/inventory';

/**
 * Mapeo explícito de productos del catálogo principal que ya están
 * representados en alguno de los siete proveedores conocidos,
 * evitando duplicados en la lista de compras.
 */
export const MAIN_TO_SUPPLIER_ITEM_MAP: Record<string, string> = {
  // Vegetales
  veg_aguacate: 'prov_mv_aguacate',
  veg_ajo: 'prov_he_ajo',
  veg_cebolla: 'prov_mv_cebolla',
  veg_cilantro: 'prov_mv_cilantro',
  veg_corozo: 'prov_mv_corozo',
  veg_limon: 'prov_mv_limon',
  veg_maracuya_f: 'prov_mv_maracuya',
  veg_pimenton: 'prov_mv_pimenton',
  veg_tamarindo: 'prov_mv_tamarindo',
  veg_tomate: 'prov_mv_tomate',

  // Desechables
  des_bolsa_10kg: 'prov_dc_bolsa_10kg',
  des_contenedor_24oz: 'prov_dc_contenedor_24oz',
  des_j1: 'prov_dc_j1',
  des_papel_absorbente: 'prov_d1_papel_absorbente',
  des_servilletas: 'prov_d1_servilleta',

  // Chiles
  chi_ancho: 'prov_he_chile_ancho',
  chi_arbol: 'prov_he_chile_arbol',
  chi_chipotle: 'prov_he_chile_chipotle',
  chi_guajillo: 'prov_he_chile_guajillo',

  // Materiales
  mat_aceite: 'prov_d1_aceite',
  mat_azucar: 'prov_d1_azucar',
  mat_crema_leche: 'prov_d1_crema_leche',
  mat_nachos: 'prov_d1_bolsa_nachos',
  mat_mayonesa: 'prov_sd_mayonesa_espezza',
  mat_pan_torta: 'prov_sd_pan_torta',
  mat_panceta_cerdo: 'prov_av_panceta_cerdo',
  mat_sal: 'prov_d1_sal',
  mat_queso_mozzarella: 'prov_sd_queso_mozzarella',
  mat_salsa_chipotle: 'prov_sd_salsa_chipotle',
  mat_tortilla: 'prov_sd_tortilla',
  mat_vinagre: 'prov_d1_vinagre',
  mat_tocineta: 'prov_av_tocineta',

  // Bebidas
  beb_coca_cola_1_5lt: 'prov_cc_coca_1_5lt',
  beb_coca_cola_p400: 'prov_cc_coca_pet_400',
  beb_corozo: 'prov_mv_corozo',
  beb_kola_roman: 'prov_cc_kola_roman_pet_400',
  beb_quattro: 'prov_cc_quattro_pet_400',
  beb_maracuya: 'prov_mv_maracuya',
  beb_tamarindo: 'prov_mv_tamarindo',

  // Especias
  esp_ajo_polvo: 'prov_he_ajo_polvo',
  esp_canela: 'prov_he_canela',
  esp_clavo_olor: 'prov_he_clavo_olor',
  esp_comino: 'prov_he_comino',
  esp_laurel: 'prov_he_laurel',
  esp_oregano: 'prov_he_oregano',
  esp_paprika: 'prov_he_paprika',
  esp_pimienta_molida: 'prov_he_pimienta_molida',
  esp_pimienta_olor: 'prov_he_pimienta_olor',
  esp_tomillo: 'prov_he_tomillo',
};

export const UNASSIGNED_GROUP_ID = 'prov_sin_asignar';
export const UNASSIGNED_GROUP_NAME = 'SIN PROVEEDOR ASIGNADO';

export interface PurchaseChecklistGroup {
  id: string;
  name: string;
  items: SupplierProductSchemaItem[];
}

export function getUnassignedSupplierItems(): SupplierProductSchemaItem[] {
  return getAllProductItems()
    .filter((product) => !(product.id in MAIN_TO_SUPPLIER_ITEM_MAP))
    .map((product, index) => ({
      id: `unassigned_${product.id}`,
      name: product.name,
      order: index + 1,
    }));
}

export function getAllPurchaseChecklistGroups(): PurchaseChecklistGroup[] {
  return [
    ...SUPPLIER_GROUPS.map((group) => ({
      id: group.id,
      name: group.name,
      items: group.items,
    })),
    {
      id: UNASSIGNED_GROUP_ID,
      name: UNASSIGNED_GROUP_NAME,
      items: getUnassignedSupplierItems(),
    },
  ];
}
