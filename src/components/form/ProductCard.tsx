import { useEffect, useState } from 'react';
import {
  QUICK_STATES,
  getQuickUnitsForProduct,
} from '../../data/inventorySchema';
import type {
  LiquidConversionSnapshot,
  ProductSchemaItem,
} from '../../types/inventory';
import {
  formatMillilitersForDisplay,
  isDensityConfigurableProduct,
} from '../../utils/densityConversion';
import { applyQuickUnit } from '../../utils/inventoryHelpers';
import {
  accumulateQuantity,
  getCompatibleUnitsForRaw,
  parseQuantityString,
} from '../../utils/quantityMath';
import { IconPlus } from './Icons';

interface ProductCardProps {
  item: ProductSchemaItem;
  value: string;
  conversion?: LiquidConversionSnapshot;
  hasConfiguredDensity?: boolean;
  onChange: (value: string) => void;
}

export function ProductCard({
  item,
  value,
  conversion,
  hasConfiguredDensity = false,
  onChange,
}: ProductCardProps) {
  const inputId = `qty-${item.id}`;
  const addInputId = `add-qty-${item.id}`;
  const isFilled = value.trim().length > 0;
  const availableUnits = getQuickUnitsForProduct(item.id);

  const [isAdding, setIsAdding] = useState(false);
  const [addAmount, setAddAmount] = useState('');
  const [addUnit, setAddUnit] = useState<string>(availableUnits[0] ?? 'und');
  const [addError, setAddError] = useState<string | null>(null);
  const [justSummed, setJustSummed] = useState(false);

  useEffect(() => {
    if (!justSummed) return;
    const timer = window.setTimeout(() => {
      setJustSummed(false);
    }, 620);
    return () => window.clearTimeout(timer);
  }, [justSummed]);

  const compatibleUnits = getCompatibleUnitsForRaw(value, availableUnits);
  const parsedCurrent = parseQuantityString(value);

  // Sincronizar la unidad efectiva de suma si el usuario editó el campo principal con el panel abierto
  const effectiveAddUnit = compatibleUnits.some(
    (u) => u.toLowerCase() === addUnit.toLowerCase(),
  )
    ? addUnit
    : parsedCurrent.kind === 'valid'
      ? parsedCurrent.displayUnit
      : (compatibleUnits[0] ?? 'und');

  const currentBlockingReason =
    parsedCurrent.kind === 'state'
      ? `El producto está marcado como «${parsedCurrent.state}». Reemplaza el estado por una cantidad antes de sumar.`
      : parsedCurrent.kind === 'missing_unit'
        ? 'La cantidad actual no tiene unidad de medida. Agrega su unidad primero o edítala manualmente.'
        : parsedCurrent.kind === 'invalid'
          ? parsedCurrent.reason
          : null;

  const handleOpenAdd = () => {
    if (isAdding) {
      setIsAdding(false);
      setAddError(null);
      return;
    }

    const defaultUnit =
      parsedCurrent.kind === 'valid'
        ? parsedCurrent.displayUnit
        : (compatibleUnits[0] ?? 'und');

    setAddAmount('');
    setAddUnit(defaultUnit);
    setAddError(null);
    setIsAdding(true);
  };

  const handleCancelAdd = () => {
    setIsAdding(false);
    setAddAmount('');
    setAddError(null);
  };

  const handleConfirmAdd = () => {
    const result = accumulateQuantity(value, addAmount, effectiveAddUnit);
    if (!result.ok) {
      setAddError(result.error);
      return;
    }

    onChange(result.formatted);
    setIsAdding(false);
    setAddAmount('');
    setAddError(null);
    setJustSummed(true);
  };

  return (
    <article
      className={`product-card ${isFilled ? 'product-card--filled' : ''}`}
    >
      <div className="product-card__header">
        <label htmlFor={inputId} className="product-card__name">
          {item.name}
        </label>
        {isFilled && (
          <button
            type="button"
            className="btn-clear"
            aria-label={`Limpiar ${item.name}`}
            onClick={() => onChange('')}
          >
            Limpiar
          </button>
        )}
      </div>

      <div className="product-card__input-row">
        <input
          id={inputId}
          type="text"
          className={`input-control product-card__input ${justSummed ? 'input-control--summed' : ''}`}
          value={value}
          onChange={(e) => {
            if (justSummed) setJustSummed(false);
            onChange(e.target.value);
          }}
          onAnimationEnd={() => setJustSummed(false)}
          placeholder="Ej: 4 und, 1/2 kg"
          autoComplete="off"
        />
        <button
          type="button"
          className={`btn-add-qty ${isAdding ? 'btn-add-qty--active' : ''}`}
          aria-label={`Sumar cantidad a ${item.name}`}
          aria-expanded={isAdding}
          onClick={handleOpenAdd}
        >
          <IconPlus size={18} />
        </button>
      </div>

      {isAdding && (
        <div
          className="add-qty-panel"
          role="region"
          aria-label={`Agregar cantidad a ${item.name}`}
        >
          <div className="add-qty-panel__summary">
            <span>
              Actual: <strong>{value.trim() || 'Vacío'}</strong>
            </span>
            {addAmount.trim() && !currentBlockingReason && (
              <span>
                Agregar:{' '}
                <strong>
                  +{addAmount.trim()} {effectiveAddUnit}
                </strong>
              </span>
            )}
          </div>

          {currentBlockingReason ? (
            <div className="add-qty-panel__error" role="alert">
              {currentBlockingReason}
            </div>
          ) : (
            <>
              <div className="field-group">
                <label htmlFor={addInputId}>Cantidad adicional</label>
                <input
                  id={addInputId}
                  type="text"
                  inputMode="decimal"
                  className="input-control"
                  value={addAmount}
                  onChange={(e) => {
                    setAddAmount(e.target.value);
                    if (addError) setAddError(null);
                  }}
                  placeholder="Ej: 3, 0.5 o 500"
                  autoComplete="off"
                />
              </div>

              <div
                className="quick-row quick-row--units"
                aria-label={`Unidades compatibles para sumar a ${item.name}`}
              >
                {compatibleUnits.map((unit) => {
                  const selected =
                    unit.toLowerCase() === effectiveAddUnit.toLowerCase();
                  return (
                    <button
                      key={unit}
                      type="button"
                      className={`chip-unit ${selected ? 'chip-unit--selected' : ''}`}
                      onClick={() => {
                        setAddUnit(unit);
                        if (addError) setAddError(null);
                      }}
                    >
                      {unit}
                    </button>
                  );
                })}
              </div>

              {addError && (
                <div className="add-qty-panel__error" role="alert">
                  {addError}
                </div>
              )}
            </>
          )}

          <div className="add-qty-panel__actions">
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={handleCancelAdd}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              disabled={Boolean(currentBlockingReason)}
              onClick={handleConfirmAdd}
            >
              Confirmar suma
            </button>
          </div>
        </div>
      )}

      {!isAdding && (
        <>
          <div
            className="quick-row"
            aria-label={`Estados rápidos para ${item.name}`}
          >
            {QUICK_STATES.map((stateLabel) => {
              const active =
                value.trim().toLowerCase() === stateLabel.toLowerCase();
              return (
                <button
                  key={stateLabel}
                  type="button"
                  className={`chip-state ${active ? 'chip-state--active' : ''}`}
                  onClick={() => onChange(active ? '' : stateLabel)}
                >
                  {stateLabel}
                </button>
              );
            })}
          </div>

          <div
            className="quick-row quick-row--units"
            aria-label={`Unidades para ${item.name}`}
          >
            {availableUnits.map((unit) => (
              <button
                key={unit}
                type="button"
                className="chip-unit"
                onClick={() => onChange(applyQuickUnit(value, unit))}
              >
                {unit}
              </button>
            ))}
          </div>
        </>
      )}

      {isDensityConfigurableProduct(item.id) && conversion && (
        <div
          className="conversion-box"
          aria-label={`Conversión de ${item.name}`}
        >
          <span>
            Peso: <strong>{value.trim()}</strong> ({conversion.grams} gr)
          </span>
          <span>
            Volumen:{' '}
            <strong>{formatMillilitersForDisplay(conversion.milliliters)}</strong>{' '}
            (densidad {conversion.density} g/ml)
          </span>
        </div>
      )}

      {isDensityConfigurableProduct(item.id) &&
        !conversion &&
        !hasConfiguredDensity &&
        parsedCurrent.kind === 'valid' &&
        parsedCurrent.family === 'mass' && (
          <p className="conversion-hint">
            Sin densidad configurada para convertir gramos a ml.
          </p>
        )}
    </article>
  );
}
