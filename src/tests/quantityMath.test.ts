import { describe, expect, it } from 'vitest';
import {
  accumulateQuantity,
  getCompatibleUnitsForRaw,
  parseQuantityString,
} from '../utils/quantityMath';

describe('v1.4 Fase 1 — quantityMath (acumulación y compatibilidad)', () => {
  it('suma masas compatibles conservando la unidad existente (2 kg + 500 gr = 2.5 kg)', () => {
    const res = accumulateQuantity('2 kg', '500', 'gr');
    expect(res).toEqual({
      ok: true,
      numericValue: 2.5,
      displayUnit: 'kg',
      formatted: '2.5 kg',
    });
  });

  it('suma gramos directos correctamente (200 gr + 300 gr = 500 gr)', () => {
    const res = accumulateQuantity('200 gr', '300', 'gr');
    expect(res).toEqual({
      ok: true,
      numericValue: 500,
      displayUnit: 'gr',
      formatted: '500 gr',
    });
  });

  it('normaliza errores de precisión decimal (0.2 kg + 0.1 kg = 0.3 kg)', () => {
    const res = accumulateQuantity('0.2 kg', '0.1', 'kg');
    expect(res).toEqual({
      ok: true,
      numericValue: 0.3,
      displayUnit: 'kg',
      formatted: '0.3 kg',
    });
  });

  it('acepta decimales con coma (0,2 kg + 0,3 kg = 0.5 kg)', () => {
    const res = accumulateQuantity('0,2 kg', '0,3', 'kg');
    expect(res).toEqual({
      ok: true,
      numericValue: 0.5,
      displayUnit: 'kg',
      formatted: '0.5 kg',
    });
  });

  it('soporta volumen (litro, litros, ml) y conteo (und, paquete/paquetes, envase, Cabezas)', () => {
    expect(accumulateQuantity('1.5 litros', '500', 'ml')).toEqual({
      ok: true,
      numericValue: 2,
      displayUnit: 'litros',
      formatted: '2 litros',
    });
    expect(accumulateQuantity('4 und', '3', 'und')).toEqual({
      ok: true,
      numericValue: 7,
      displayUnit: 'und',
      formatted: '7 und',
    });
    expect(accumulateQuantity('2 paquete', '3', 'paquetes')).toEqual({
      ok: true,
      numericValue: 5,
      displayUnit: 'paquete',
      formatted: '5 paquete',
    });
    expect(accumulateQuantity('1 envase', '2', 'envase')).toEqual({
      ok: true,
      numericValue: 3,
      displayUnit: 'envase',
      formatted: '3 envase',
    });
    expect(accumulateQuantity('10 Cabezas', '5', 'Cabezas')).toEqual({
      ok: true,
      numericValue: 15,
      displayUnit: 'Cabezas',
      formatted: '15 Cabezas',
    });
  });

  it('permite registrar primera cantidad cuando el campo está vacío', () => {
    const res = accumulateQuantity('', '2,5', 'kg');
    expect(res).toEqual({
      ok: true,
      numericValue: 2.5,
      displayUnit: 'kg',
      formatted: '2.5 kg',
    });
  });

  it('rechaza sumas entre dimensiones incompatibles (kg + litros, gr + ml, und + paquete)', () => {
    const massVol = accumulateQuantity('2 kg', '1', 'litros');
    expect(massVol.ok).toBe(false);

    const grMl = accumulateQuantity('500 gr', '250', 'ml');
    expect(grMl.ok).toBe(false);

    const undPkg = accumulateQuantity('4 und', '2', 'paquete');
    expect(undPkg.ok).toBe(false);
  });

  it('rechaza estados No hay y Por Preparar indicando que deben reemplazarse primero', () => {
    const noHay = accumulateQuantity('No hay', '2', 'kg');
    expect(noHay.ok).toBe(false);
    if (!noHay.ok) {
      expect(noHay.error).toMatch(/No hay/i);
    }

    const porPreparar = accumulateQuantity('Por Preparar', '3', 'und');
    expect(porPreparar.ok).toBe(false);
    if (!porPreparar.ok) {
      expect(porPreparar.error).toMatch(/Por Preparar/i);
    }
  });

  it('rechaza cantidad sin unidad, texto libre no interpretable y formatos ambiguos (1/2 kg, 4 Paquetes - 6 und)', () => {
    expect(accumulateQuantity('4', '2', 'und').ok).toBe(false);
    expect(accumulateQuantity('caja abierta', '1', 'und').ok).toBe(false);
    expect(accumulateQuantity('1/2 kg', '1', 'kg').ok).toBe(false);
    expect(accumulateQuantity('4 Paquetes - 6 und', '1', 'paquete').ok).toBe(
      false,
    );
    expect(accumulateQuantity('2 kg', '1/2', 'kg').ok).toBe(false);
  });

  it('rechaza valores negativos, cero, NaN, Infinity, notación científica y magnitudes extremas', () => {
    expect(accumulateQuantity('2 kg', '0', 'kg').ok).toBe(false);
    expect(accumulateQuantity('2 kg', '-1', 'kg').ok).toBe(false);
    expect(accumulateQuantity('2 kg', 'abc', 'kg').ok).toBe(false);
    expect(accumulateQuantity('2 kg', '', 'kg').ok).toBe(false);
    expect(accumulateQuantity('2 kg', 'NaN', 'kg').ok).toBe(false);
    expect(accumulateQuantity('2 kg', 'Infinity', 'kg').ok).toBe(false);
    expect(accumulateQuantity('2 kg', '1e5', 'kg').ok).toBe(false);
    expect(accumulateQuantity('1e5 kg', '1', 'kg').ok).toBe(false);
    expect(accumulateQuantity('NaN kg', '1', 'kg').ok).toBe(false);
    expect(accumulateQuantity('Infinity kg', '1', 'kg').ok).toBe(false);
    expect(accumulateQuantity('999999 kg', '5', 'kg').ok).toBe(false);
    expect(accumulateQuantity('2 kg', '1000001', 'kg').ok).toBe(false);
    expect(accumulateQuantity('2 kg', '0.1234567', 'kg').ok).toBe(false);
    expect(parseQuantityString('-3 kg').kind).toBe('invalid');
  });

  it('rechaza estado legado -- sin alterar el valor', () => {
    const res = accumulateQuantity('--', '2', 'und');
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toMatch(/--/);
    }
  });

  it('evita notación científica y mantiene precisión decimal exacta en rangos válidos', () => {
    const res = accumulateQuantity('125000 gr', '250', 'gr');
    expect(res).toEqual({
      ok: true,
      numericValue: 125250,
      displayUnit: 'gr',
      formatted: '125250 gr',
    });
    expect(res.ok && res.formatted).not.toContain('e+');

    const smallRes = accumulateQuantity('0.0005 kg', '0.0005', 'kg');
    expect(smallRes).toEqual({
      ok: true,
      numericValue: 0.001,
      displayUnit: 'kg',
      formatted: '0.001 kg',
    });
  });

  it('filtra unidades compatibles según la cantidad existente', () => {
    expect(
      getCompatibleUnitsForRaw('2 kg', [
        'und',
        'gr',
        'kg',
        'litro',
        'litros',
      ]),
    ).toEqual(['gr', 'kg']);

    expect(
      getCompatibleUnitsForRaw('1 litro', ['und', 'gr', 'kg', 'litro', 'litros']),
    ).toEqual(['ml', 'litro', 'litros']);
  });
});
