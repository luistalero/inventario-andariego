import {
  QUICK_STATES,
  getQuickUnitsForProduct,
} from '../../data/inventorySchema';
import type { ProductSchemaItem } from '../../types/inventory';
import { applyQuickUnit } from '../../utils/inventoryHelpers';

interface ProductCardProps {
  item: ProductSchemaItem;
  value: string;
  onChange: (value: string) => void;
}

export function ProductCard({ item, value, onChange }: ProductCardProps) {
  const inputId = `qty-${item.id}`;
  const isFilled = value.trim().length > 0;
  const availableUnits = getQuickUnitsForProduct(item.id);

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

      <input
        id={inputId}
        type="text"
        className="input-control product-card__input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Ej: 4 und, 1/2 kg, No hay"
        autoComplete="off"
      />

      <div className="quick-row" aria-label={`Estados rápidos para ${item.name}`}>
        {QUICK_STATES.map((stateLabel) => {
          const active = value.trim().toLowerCase() === stateLabel.toLowerCase();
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

      <div className="quick-row quick-row--units" aria-label={`Unidades para ${item.name}`}>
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
    </article>
  );
}
