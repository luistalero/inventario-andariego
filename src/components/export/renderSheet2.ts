import {
  INVENTORY_CATEGORIES,
  PORTION_ITEMS,
  SPECIAL_FULL_ROW_ITEM,
} from '../../data/inventorySchema';
import {
  UNASSIGNED_GROUP_ID,
  getAllPurchaseChecklistGroups,
} from '../../data/supplierCatalog';
import type { InventoryRecord } from '../../types/inventory';
import {
  createSheetCanvas,
  drawCheckboxMark,
  drawFittedText,
  drawRect,
  waitForFontsReady,
  wrapTextLines,
} from './canvasPrimitives';
import { EXPORT_TEMPLATES_CONFIG } from './exportConfig';

interface ChecklistBlock {
  title: string;
  rows: Array<{ label: string; checked: boolean }>;
}

function buildPurchaseColumns(record: InventoryRecord): ChecklistBlock[][] {
  const groups = getAllPurchaseChecklistGroups();
  const byId = new Map(groups.map((g) => [g.id, g]));

  const toBlock = (groupId: string): ChecklistBlock => {
    const group = byId.get(groupId);
    if (!group) {
      return { title: groupId, rows: [] };
    }
    return {
      title: group.name,
      rows: group.items.map((item) => ({
        label: item.name,
        checked: Boolean(record.supplierChecks[item.id]),
      })),
    };
  };

  // Columna 1: 5 proveedores (31 ítems)
  const col1: ChecklistBlock[] = [
    toBlock('prov_coca_cola'),
    toBlock('prov_desechables_cesar'),
    toBlock('prov_mercado_valledupar'),
    toBlock('prov_avipolu'),
    toBlock('prov_santana_ds'),
  ];

  // Columna 2: 2 proveedores (25 ítems) + 4 filas adicionales editables
  const col2: ChecklistBlock[] = [
    toBlock('prov_hierbas_especias'),
    toBlock('prov_tiendas_d1'),
    {
      title: 'PRODUCTOS ADICIONALES',
      rows: record.extraSupplierRows.map((row) => ({
        label: row.name,
        checked: row.checked,
      })),
    },
  ];

  // Columna 3: SIN PROVEEDOR ASIGNADO (44 ítems)
  const col3: ChecklistBlock[] = [toBlock(UNASSIGNED_GROUP_ID)];

  return [col1, col2, col3];
}

export async function renderSheet2Canvas(
  record: InventoryRecord,
): Promise<HTMLCanvasElement> {
  await waitForFontsReady();

  const { canvas, ctx } = createSheetCanvas();
  const marginX = 52;
  const contentW = EXPORT_TEMPLATES_CONFIG.sheetWidthPx - marginX * 2; // 1550
  let y = 44;

  // 1. CONTINUACIÓN DE ESPECIAS (Hoja 2)
  const sepW = 36;
  const blockW = (contentW - sepW) / 2;
  const subColW = blockW / 2;
  const leftBlockX = marginX;
  const sepX = marginX + blockW;
  const rightBlockX = sepX + sepW;

  const especiasCat = INVENTORY_CATEGORIES.find((c) => c.id === 'especias');
  const especiasSheet2 =
    especiasCat?.items.filter(
      (item) => item.sheet === 2 && item.id !== SPECIAL_FULL_ROW_ITEM.id,
    ) ?? [];

  const titleH = 30;
  drawRect(
    ctx,
    { x: leftBlockX, y, w: blockW, h: titleH },
    {
      fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
      stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
      lineWidth: 1.5,
    },
  );
  drawFittedText(
    ctx,
    'ESPECIAS (CONTINUACIÓN)',
    { x: leftBlockX, y, w: blockW, h: titleH },
    { color: '#ffffff', baseSize: 16, weight: 'bold' },
  );
  drawRect(
    ctx,
    { x: sepX, y, w: sepW, h: titleH },
    {
      fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
      stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
      lineWidth: 1.5,
    },
  );
  drawRect(
    ctx,
    { x: rightBlockX, y, w: blockW, h: titleH },
    {
      fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
      stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
      lineWidth: 1.5,
    },
  );
  drawFittedText(
    ctx,
    'CANTIDAD',
    { x: rightBlockX, y, w: blockW, h: titleH },
    { color: '#ffffff', baseSize: 16, weight: 'bold' },
  );
  y += titleH;

  const especiasRowH = 36;
  for (let i = 0; i < especiasSheet2.length; i += 2) {
    const leftItem = especiasSheet2[i];
    const rightItem = especiasSheet2[i + 1];

    drawRect(
      ctx,
      { x: leftBlockX, y, w: subColW, h: especiasRowH },
      { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.2 },
    );
    drawFittedText(
      ctx,
      leftItem.name,
      { x: leftBlockX, y, w: subColW, h: especiasRowH },
      { baseSize: 17, weight: '600' },
    );

    drawRect(
      ctx,
      { x: leftBlockX + subColW, y, w: subColW, h: especiasRowH },
      { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.2 },
    );
    if (rightItem) {
      drawFittedText(
        ctx,
        rightItem.name,
        { x: leftBlockX + subColW, y, w: subColW, h: especiasRowH },
        { baseSize: 17, weight: '600' },
      );
    }

    drawRect(
      ctx,
      { x: sepX, y, w: sepW, h: especiasRowH },
      {
        fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
        stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
        lineWidth: 1.2,
      },
    );

    drawRect(
      ctx,
      { x: rightBlockX, y, w: subColW, h: especiasRowH },
      { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.2 },
    );
    drawFittedText(
      ctx,
      record.quantities[leftItem.id] ?? '',
      { x: rightBlockX, y, w: subColW, h: especiasRowH },
      {
        color: EXPORT_TEMPLATES_CONFIG.inkColor,
        baseSize: 18,
        weight: 'bold',
      },
    );

    drawRect(
      ctx,
      { x: rightBlockX + subColW, y, w: subColW, h: especiasRowH },
      { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.2 },
    );
    if (rightItem) {
      drawFittedText(
        ctx,
        record.quantities[rightItem.id] ?? '',
        { x: rightBlockX + subColW, y, w: subColW, h: especiasRowH },
        {
          color: EXPORT_TEMPLATES_CONFIG.inkColor,
          baseSize: 18,
          weight: 'bold',
        },
      );
    }

    y += especiasRowH;
  }

  // 2. ADOBO PREPARADO (fila única)
  const adoboRowH = 38;
  drawRect(
    ctx,
    { x: leftBlockX, y, w: blockW, h: adoboRowH },
    { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.5 },
  );
  drawFittedText(
    ctx,
    SPECIAL_FULL_ROW_ITEM.name,
    { x: leftBlockX, y, w: blockW, h: adoboRowH },
    { baseSize: 18, weight: 'bold' },
  );
  drawRect(
    ctx,
    { x: sepX, y, w: sepW, h: adoboRowH },
    {
      fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
      stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
      lineWidth: 1.5,
    },
  );
  drawRect(
    ctx,
    { x: rightBlockX, y, w: blockW, h: adoboRowH },
    { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.5 },
  );
  drawFittedText(
    ctx,
    record.quantities[SPECIAL_FULL_ROW_ITEM.id] ?? '',
    { x: rightBlockX, y, w: blockW, h: adoboRowH },
    {
      color: EXPORT_TEMPLATES_CONFIG.inkColor,
      baseSize: 19,
      weight: 'bold',
    },
  );
  y += adoboRowH;

  // 3. PORCIONES (GRAMAJE | PORCIONES)
  const portionHeaderH = 32;
  drawRect(
    ctx,
    { x: leftBlockX, y, w: blockW, h: portionHeaderH },
    {
      fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
      stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
      lineWidth: 1.5,
    },
  );
  drawFittedText(
    ctx,
    'PORCIONES',
    { x: leftBlockX, y, w: blockW, h: portionHeaderH },
    { color: '#ffffff', baseSize: 17, weight: 'bold' },
  );
  drawRect(
    ctx,
    { x: sepX, y, w: sepW, h: portionHeaderH },
    {
      fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
      stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
      lineWidth: 1.5,
    },
  );
  drawRect(
    ctx,
    { x: rightBlockX, y, w: subColW, h: portionHeaderH },
    {
      fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
      stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
      lineWidth: 1.5,
    },
  );
  drawFittedText(
    ctx,
    'GRAMAJE',
    { x: rightBlockX, y, w: subColW, h: portionHeaderH },
    { color: '#ffffff', baseSize: 17, weight: 'bold' },
  );
  drawRect(
    ctx,
    { x: rightBlockX + subColW, y, w: subColW, h: portionHeaderH },
    {
      fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
      stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
      lineWidth: 1.5,
    },
  );
  drawFittedText(
    ctx,
    'PORCIONES',
    { x: rightBlockX + subColW, y, w: subColW, h: portionHeaderH },
    { color: '#ffffff', baseSize: 17, weight: 'bold' },
  );
  y += portionHeaderH;

  const portionRowH = 36;
  for (const portion of PORTION_ITEMS) {
    const val = record.portions[portion.id] ?? { gramaje: '', porciones: '' };

    drawRect(
      ctx,
      { x: leftBlockX, y, w: blockW, h: portionRowH },
      { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.2 },
    );
    drawFittedText(
      ctx,
      portion.name,
      { x: leftBlockX, y, w: blockW, h: portionRowH },
      { baseSize: 17, weight: 'bold' },
    );

    drawRect(
      ctx,
      { x: sepX, y, w: sepW, h: portionRowH },
      {
        fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
        stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
        lineWidth: 1.2,
      },
    );

    drawRect(
      ctx,
      { x: rightBlockX, y, w: subColW, h: portionRowH },
      { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.2 },
    );
    drawFittedText(
      ctx,
      val.gramaje,
      { x: rightBlockX, y, w: subColW, h: portionRowH },
      { color: EXPORT_TEMPLATES_CONFIG.inkColor, baseSize: 18, weight: 'bold' },
    );

    drawRect(
      ctx,
      { x: rightBlockX + subColW, y, w: subColW, h: portionRowH },
      { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.2 },
    );
    drawFittedText(
      ctx,
      val.porciones,
      { x: rightBlockX + subColW, y, w: subColW, h: portionRowH },
      { color: EXPORT_TEMPLATES_CONFIG.inkColor, baseSize: 18, weight: 'bold' },
    );

    y += portionRowH;
  }

  y += 14;

  // 4. CUADRO DE OBSERVACIONES (4 renglones)
  const obsHeaderH = 32;
  drawRect(
    ctx,
    { x: marginX, y, w: contentW, h: obsHeaderH },
    {
      fill: EXPORT_TEMPLATES_CONFIG.subHeaderBgColor,
      stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
      lineWidth: 1.5,
    },
  );
  drawFittedText(
    ctx,
    'CUADRO DE OBSERVACIONES',
    { x: marginX, y, w: contentW, h: obsHeaderH },
    { baseSize: 17, weight: 'bold' },
  );
  y += obsHeaderH;

  const obsLineH = 36;
  ctx.font = `600 18px ${EXPORT_TEMPLATES_CONFIG.fontFamily}`;
  const obsLines = wrapTextLines(ctx, record.observations, contentW - 32, 4);

  for (let i = 0; i < 4; i++) {
    drawRect(
      ctx,
      { x: marginX, y, w: contentW, h: obsLineH },
      { fill: '#ffffff', stroke: EXPORT_TEMPLATES_CONFIG.borderColor, lineWidth: 1.2 },
    );
    const lineText = obsLines[i] ?? '';
    if (lineText) {
      drawFittedText(
        ctx,
        lineText,
        { x: marginX, y, w: contentW, h: obsLineH },
        {
          color: EXPORT_TEMPLATES_CONFIG.inkColor,
          baseSize: 18,
          weight: '600',
          align: 'left',
          paddingX: 16,
        },
      );
    }
    y += obsLineH;
  }

  y += 16;

  // 5. SECCIÓN OBLIGATORIO COMPRAR (7 proveedores + SIN PROVEEDOR ASIGNADO + 4 filas adicionales)
  const bannerH = 50;
  drawRect(
    ctx,
    { x: marginX, y, w: contentW, h: bannerH },
    {
      fill: EXPORT_TEMPLATES_CONFIG.headerBgColor,
      stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
      lineWidth: 1.5,
    },
  );
  drawFittedText(
    ctx,
    'OBLIGATORIO COMPRAR  —  Productos marcados con X deben comprarse obligatoriamente',
    { x: marginX, y, w: contentW, h: bannerH },
    { color: '#ffffff', baseSize: 19, weight: 'bold' },
  );
  y += bannerH + 12;

  const columns = buildPurchaseColumns(record);
  const colGap = 22;
  const colW = (contentW - colGap * 2) / 3; // 502 px por columna
  const checkW = 64;
  const nameW = colW - checkW;

  const groupHeaderH = 30;
  const itemRowH = 32;
  const groupGap = 8;

  columns.forEach((colBlocks, colIdx) => {
    const colX = marginX + colIdx * (colW + colGap);
    let colY = y;

    for (const block of colBlocks) {
      // Encabezado del proveedor o bloque
      drawRect(
        ctx,
        { x: colX, y: colY, w: colW, h: groupHeaderH },
        {
          fill: EXPORT_TEMPLATES_CONFIG.subHeaderBgColor,
          stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
          lineWidth: 1.4,
        },
      );
      drawFittedText(
        ctx,
        block.title,
        { x: colX, y: colY, w: colW, h: groupHeaderH },
        { baseSize: 15, weight: 'bold', align: 'left', paddingX: 10 },
      );
      colY += groupHeaderH;

      // Filas de productos + casilla
      for (const row of block.rows) {
        drawRect(
          ctx,
          { x: colX, y: colY, w: nameW, h: itemRowH },
          {
            fill: '#ffffff',
            stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
            lineWidth: 1,
          },
        );

        const isExtraBlock = block.title === 'PRODUCTOS ADICIONALES';
        drawFittedText(
          ctx,
          row.label,
          { x: colX, y: colY, w: nameW, h: itemRowH },
          {
            color: isExtraBlock
              ? EXPORT_TEMPLATES_CONFIG.inkColor
              : EXPORT_TEMPLATES_CONFIG.printedTextColor,
            baseSize: 16,
            weight: isExtraBlock ? 'bold' : '600',
            align: 'left',
            paddingX: 10,
          },
        );

        drawCheckboxMark(
          ctx,
          { x: colX + nameW, y: colY, w: checkW, h: itemRowH },
          row.checked,
        );

        colY += itemRowH;
      }

      colY += groupGap;
    }
  });

  return canvas;
}
