import { EXPORT_TEMPLATES_CONFIG } from './exportConfig';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export async function waitForFontsReady(): Promise<void> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Continuar con fuentes del sistema si document.fonts falla
    }
  }
}

export function createSheetCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = EXPORT_TEMPLATES_CONFIG.sheetWidthPx;
  canvas.height = EXPORT_TEMPLATES_CONFIG.sheetHeightPx;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(
      'No se pudo inicializar el contexto gráfico 2D para generar la imagen.',
    );
  }

  ctx.fillStyle = EXPORT_TEMPLATES_CONFIG.sheetBgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  return { canvas, ctx };
}

export function drawRect(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  options: {
    fill?: string;
    stroke?: string;
    lineWidth?: number;
  } = {},
): void {
  if (options.fill) {
    ctx.fillStyle = options.fill;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  }
  if (options.stroke) {
    ctx.strokeStyle = options.stroke;
    ctx.lineWidth = options.lineWidth ?? 1.5;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  }
}

/**
 * Dibuja texto en una sola línea ajustando automáticamente el tamaño de fuente
 * hacia abajo hasta que quepa dentro de maxWidth, evitando desbordamientos.
 */
export function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  rect: Rect,
  options: {
    color?: string;
    baseSize?: number;
    minSize?: number;
    weight?: 'normal' | 'bold' | '600' | '700';
    align?: CanvasTextAlign;
    paddingX?: number;
  } = {},
): void {
  const cleanText = text.trim();
  if (!cleanText) return;

  const baseSize = options.baseSize ?? 19;
  const minSize = options.minSize ?? 11;
  const weight = options.weight ?? 'normal';
  const align = options.align ?? 'center';
  const paddingX = options.paddingX ?? 10;
  const maxWidth = Math.max(20, rect.w - paddingX * 2);

  let fontSize = baseSize;
  ctx.font = `${weight} ${fontSize}px ${EXPORT_TEMPLATES_CONFIG.fontFamily}`;

  while (fontSize > minSize && ctx.measureText(cleanText).width > maxWidth) {
    fontSize -= 1;
    ctx.font = `${weight} ${fontSize}px ${EXPORT_TEMPLATES_CONFIG.fontFamily}`;
  }

  let outputText = cleanText;
  if (ctx.measureText(outputText).width > maxWidth) {
    while (
      outputText.length > 1 &&
      ctx.measureText(`${outputText}…`).width > maxWidth
    ) {
      outputText = outputText.slice(0, -1);
    }
    outputText = `${outputText}…`;
  }

  ctx.fillStyle = options.color ?? EXPORT_TEMPLATES_CONFIG.printedTextColor;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';

  let textX = rect.x + rect.w / 2;
  if (align === 'left') {
    textX = rect.x + paddingX;
  } else if (align === 'right') {
    textX = rect.x + rect.w - paddingX;
  }

  const textY = rect.y + rect.h / 2 + 1;
  ctx.fillText(outputText, textX, textY);
}

/**
 * Divide un texto en líneas que caben dentro de maxWidth, respetando saltos de línea
 * manuales y ajustando palabras largas.
 */
export function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const paragraphs = normalized.split('\n');
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    if (lines.length >= maxLines) break;
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }

    let currentLine = '';
    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          lines.push(currentLine);
          if (lines.length >= maxLines) break;
          currentLine = word;
        } else {
          // Palabra individual más larga que maxWidth: recortar con elipsis
          let clipped = word;
          while (
            clipped.length > 1 &&
            ctx.measureText(`${clipped}…`).width > maxWidth
          ) {
            clipped = clipped.slice(0, -1);
          }
          lines.push(`${clipped}…`);
          if (lines.length >= maxLines) break;
          currentLine = '';
        }
      }
    }

    if (currentLine && lines.length < maxLines) {
      lines.push(currentLine);
    }
  }

  return lines.slice(0, maxLines);
}

/**
 * Dibuja una casilla cuadrada y una X en azul oscuro cuando está marcada.
 */
export function drawCheckboxMark(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  checked: boolean,
): void {
  drawRect(ctx, rect, {
    fill: '#ffffff',
    stroke: EXPORT_TEMPLATES_CONFIG.borderColor,
    lineWidth: 1.2,
  });

  const boxSize = Math.min(20, rect.h - 10);
  const bx = rect.x + (rect.w - boxSize) / 2;
  const by = rect.y + (rect.h - boxSize) / 2;

  ctx.strokeStyle = EXPORT_TEMPLATES_CONFIG.lightBorderColor;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bx, by, boxSize, boxSize);

  if (checked) {
    ctx.strokeStyle = EXPORT_TEMPLATES_CONFIG.inkColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const inset = 4;
    ctx.beginPath();
    ctx.moveTo(bx + inset, by + inset);
    ctx.lineTo(bx + boxSize - inset, by + boxSize - inset);
    ctx.moveTo(bx + boxSize - inset, by + inset);
    ctx.lineTo(bx + inset, by + boxSize - inset);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}
