import {
  LEGACY_QUICK_STATES,
  QUICK_STATES,
} from '../data/inventorySchema';

export type UnitFamily =
  | 'mass'
  | 'volume'
  | 'count_und'
  | 'count_paquete'
  | 'count_envase'
  | 'count_cabezas';

interface UnitDefinition {
  family: UnitFamily;
  factorToBase: number;
  canonicalDisplay: string;
}

export const MAX_SAFE_QUANTITY = 1_000_000;
const MAX_DECIMAL_PLACES = 6;

const UNIT_DEFINITIONS: Record<string, UnitDefinition> = {
  gr: { family: 'mass', factorToBase: 1, canonicalDisplay: 'gr' },
  kg: { family: 'mass', factorToBase: 1000, canonicalDisplay: 'kg' },
  ml: { family: 'volume', factorToBase: 1, canonicalDisplay: 'ml' },
  litro: { family: 'volume', factorToBase: 1000, canonicalDisplay: 'litro' },
  litros: { family: 'volume', factorToBase: 1000, canonicalDisplay: 'litros' },
  und: { family: 'count_und', factorToBase: 1, canonicalDisplay: 'und' },
  paquete: {
    family: 'count_paquete',
    factorToBase: 1,
    canonicalDisplay: 'paquete',
  },
  paquetes: {
    family: 'count_paquete',
    factorToBase: 1,
    canonicalDisplay: 'paquetes',
  },
  envase: {
    family: 'count_envase',
    factorToBase: 1,
    canonicalDisplay: 'envase',
  },
  cabezas: {
    family: 'count_cabezas',
    factorToBase: 1,
    canonicalDisplay: 'Cabezas',
  },
};

export type ParsedQuantity =
  | { kind: 'empty' }
  | { kind: 'state'; state: string }
  | {
      kind: 'valid';
      value: number;
      unitKey: string;
      displayUnit: string;
      family: UnitFamily;
      factorToBase: number;
    }
  | {
      kind: 'missing_unit';
      value: number;
    }
  | {
      kind: 'invalid';
      reason: string;
    };

export type AccumulateResult =
  | {
      ok: true;
      formatted: string;
      numericValue: number;
      displayUnit: string;
    }
  | {
      ok: false;
      error: string;
    };

const STRICT_QUANTITY_REGEX =
  /^([+-]?\d+(?:[.,]\d+)?)(?:\s*([a-zA-ZáéíóúÁÉÍÓÚñÑ]+))?$/;

function countDecimals(numericLiteral: string): number {
  const normalized = numericLiteral.replace(',', '.');
  const dotIdx = normalized.indexOf('.');
  return dotIdx >= 0 ? normalized.length - dotIdx - 1 : 0;
}

/**
 * Elimina únicamente ruido binario de punto flotante (ej. 0.30000000000000004 -> 0.3)
 * sin truncar cantidades válidas de inventario.
 */
function cleanFloatNoise(num: number): number {
  return Number(num.toPrecision(12));
}

export function formatNormalizedQuantity(
  value: number,
  displayUnit: string,
): string {
  const clean = cleanFloatNoise(value);
  return `${clean} ${displayUnit}`;
}

export function parseQuantityString(raw: string): ParsedQuantity {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { kind: 'empty' };
  }

  const allStates: readonly string[] = [
    ...QUICK_STATES,
    ...LEGACY_QUICK_STATES,
  ];
  const matchedState = allStates.find(
    (s) => s.toLowerCase() === trimmed.toLowerCase(),
  );
  if (matchedState) {
    return { kind: 'state', state: matchedState };
  }

  // Rechazar fracciones o expresiones compuestas explícitamente
  if (trimmed.includes('/')) {
    return {
      kind: 'invalid',
      reason:
        'La cantidad actual usa una fracción o formato ambiguo. Edítala manualmente antes de sumar.',
    };
  }

  const match = STRICT_QUANTITY_REGEX.exec(trimmed);
  if (!match) {
    return {
      kind: 'invalid',
      reason:
        'La cantidad actual tiene texto libre o formato no numérico. Edítala manualmente antes de sumar.',
    };
  }

  if (countDecimals(match[1]) > MAX_DECIMAL_PLACES) {
    return {
      kind: 'invalid',
      reason: `La cantidad actual supera el máximo de ${MAX_DECIMAL_PLACES} decimales permitidos.`,
    };
  }

  const numericStr = match[1].replace(',', '.');
  const value = Number(numericStr);
  if (!Number.isFinite(value) || value < 0 || value > MAX_SAFE_QUANTITY) {
    return {
      kind: 'invalid',
      reason: `La cantidad numérica debe estar entre 0 y ${MAX_SAFE_QUANTITY.toLocaleString('es-CO')}.`,
    };
  }

  const rawUnit = match[2];
  if (!rawUnit) {
    return { kind: 'missing_unit', value };
  }

  const unitKey = rawUnit.toLowerCase();
  const def = UNIT_DEFINITIONS[unitKey];
  if (!def) {
    return {
      kind: 'invalid',
      reason: `La unidad "${rawUnit}" no está soportada para suma automática.`,
    };
  }

  return {
    kind: 'valid',
    value,
    unitKey,
    displayUnit: rawUnit,
    family: def.family,
    factorToBase: def.factorToBase,
  };
}

export function getCompatibleUnitsForRaw(
  raw: string,
  fallbackUnits: string[],
): string[] {
  const parsed = parseQuantityString(raw);
  if (parsed.kind !== 'valid') {
    return fallbackUnits;
  }

  const compatible = fallbackUnits.filter((u) => {
    const def = UNIT_DEFINITIONS[u.toLowerCase()];
    return def?.family === parsed.family;
  });

  if (
    parsed.family === 'volume' &&
    !compatible.some((u) => u.toLowerCase() === 'ml')
  ) {
    return ['ml', ...compatible];
  }

  return compatible.length > 0 ? compatible : [parsed.displayUnit];
}

export function accumulateQuantity(
  currentRaw: string,
  additionAmountRaw: string,
  additionUnitRaw: string,
): AccumulateResult {
  const amountTrimmed = additionAmountRaw.trim();
  if (!amountTrimmed) {
    return {
      ok: false,
      error: 'Ingresa una cantidad adicional para sumar.',
    };
  }

  if (amountTrimmed.includes('/')) {
    return {
      ok: false,
      error: 'No se permiten fracciones como 1/2. Usa decimales (ej: 0.5).',
    };
  }

  const amountMatch = /^([+-]?\d+(?:[.,]\d+)?)$/.exec(amountTrimmed);
  if (!amountMatch) {
    return {
      ok: false,
      error:
        'La cantidad adicional debe ser un número decimal válido sin notación científica (ej: 2, 0.5 o 0,5).',
    };
  }

  if (countDecimals(amountMatch[1]) > MAX_DECIMAL_PLACES) {
    return {
      ok: false,
      error: `La cantidad adicional supera el máximo de ${MAX_DECIMAL_PLACES} decimales permitidos.`,
    };
  }

  const addValue = Number(amountMatch[1].replace(',', '.'));
  if (!Number.isFinite(addValue) || addValue <= 0 || addValue > MAX_SAFE_QUANTITY) {
    return {
      ok: false,
      error: `La cantidad adicional debe ser mayor que 0 y menor o igual a ${MAX_SAFE_QUANTITY.toLocaleString('es-CO')}.`,
    };
  }

  const unitTrimmed = additionUnitRaw.trim();
  const addDef = UNIT_DEFINITIONS[unitTrimmed.toLowerCase()];
  if (!addDef) {
    return {
      ok: false,
      error: 'Selecciona una unidad válida para la cantidad adicional.',
    };
  }

  const currentParsed = parseQuantityString(currentRaw);

  if (currentParsed.kind === 'empty') {
    const normalized = cleanFloatNoise(addValue);
    return {
      ok: true,
      numericValue: normalized,
      displayUnit: addDef.canonicalDisplay,
      formatted: formatNormalizedQuantity(normalized, addDef.canonicalDisplay),
    };
  }

  if (currentParsed.kind === 'state') {
    return {
      ok: false,
      error: `El producto está marcado como «${currentParsed.state}». Reemplaza el estado por una cantidad antes de sumar.`,
    };
  }

  if (currentParsed.kind === 'missing_unit') {
    return {
      ok: false,
      error:
        'La cantidad actual no tiene unidad de medida. Agrega su unidad primero o edítala manualmente.',
    };
  }

  if (currentParsed.kind === 'invalid') {
    return {
      ok: false,
      error: currentParsed.reason,
    };
  }

  if (currentParsed.family !== addDef.family) {
    return {
      ok: false,
      error: `Unidades incompatibles: no puedes sumar ${currentParsed.displayUnit} con ${addDef.canonicalDisplay}.`,
    };
  }

  const currentBase = currentParsed.value * currentParsed.factorToBase;
  const addBase = addValue * addDef.factorToBase;
  const totalBase = cleanFloatNoise(currentBase + addBase);
  const totalInCurrentUnit = cleanFloatNoise(
    totalBase / currentParsed.factorToBase,
  );

  if (
    !Number.isFinite(totalInCurrentUnit) ||
    totalInCurrentUnit > MAX_SAFE_QUANTITY
  ) {
    return {
      ok: false,
      error: `El total acumulado excede el límite máximo permitido (${MAX_SAFE_QUANTITY.toLocaleString('es-CO')}).`,
    };
  }

  return {
    ok: true,
    numericValue: totalInCurrentUnit,
    displayUnit: currentParsed.displayUnit,
    formatted: formatNormalizedQuantity(
      totalInCurrentUnit,
      currentParsed.displayUnit,
    ),
  };
}
