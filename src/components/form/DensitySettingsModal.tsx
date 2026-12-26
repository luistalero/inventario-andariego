import { useState } from 'react';
import type { LiquidDensitiesConfig } from '../../types/inventory';
import {
  LIQUID_DENSITY_PRODUCTS,
  validateDensityInput,
} from '../../utils/densityConversion';

interface DensitySettingsModalProps {
  densities: LiquidDensitiesConfig;
  onSaveDensity: (productId: string, density: number | null) => Promise<void>;
  onClose: () => void;
}

export function DensitySettingsModal({
  densities,
  onSaveDensity,
  onClose,
}: DensitySettingsModalProps) {
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const item of LIQUID_DENSITY_PRODUCTS) {
      const val = densities[item.id];
      init[item.id] = val !== undefined ? String(val) : '';
    }
    return init;
  });
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSaveOne = async (productId: string, productName: string) => {
    const raw = draftInputs[productId] ?? '';
    const validation = validateDensityInput(raw);
    if (!validation.ok) {
      setErrors((prev) => ({ ...prev, [productId]: validation.error }));
      setSavedNotice(null);
      return;
    }

    await onSaveDensity(productId, validation.value);
    setErrors((prev) => ({ ...prev, [productId]: null }));
    setDraftInputs((prev) => ({
      ...prev,
      [productId]: String(validation.value),
    }));
    setSavedNotice(
      `Densidad de ${productName} guardada (${validation.value} g/ml).`,
    );
  };

  const handleClearOne = async (productId: string, productName: string) => {
    await onSaveDensity(productId, null);
    setDraftInputs((prev) => ({ ...prev, [productId]: '' }));
    setErrors((prev) => ({ ...prev, [productId]: null }));
    setSavedNotice(`Densidad de ${productName} eliminada.`);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="density-modal-title"
    >
      <div className="modal-card modal-card--scroll">
        <div className="card-header-row" style={{ marginBottom: '8px' }}>
          <h2 id="density-modal-title">Densidades (gr → ml)</h2>
          <button
            type="button"
            className="btn btn--sm btn--secondary"
            onClick={onClose}
          >
            Cerrar
          </button>
        </div>

        <p className="modal-subtext" style={{ marginBottom: '12px' }}>
          Configura la densidad individual en <strong>g/ml</strong> para cada
          producto líquido. Los cambios aplican a nuevos registros sin alterar
          inventarios anteriores.
        </p>

        {savedNotice && (
          <div
            className="feedback-banner feedback-banner--success"
            role="status"
            style={{ marginBottom: '12px' }}
          >
            {savedNotice}
          </div>
        )}

        <div className="density-list">
          {LIQUID_DENSITY_PRODUCTS.map((product) => {
            const currentDensity = densities[product.id];
            const inputId = `density-${product.id}`;
            const errorMsg = errors[product.id];

            return (
              <div key={product.id} className="density-item">
                <div className="card-header-row">
                  <label htmlFor={inputId} className="density-item__title">
                    {product.name}
                  </label>
                  <span
                    className={`status-pill ${
                      currentDensity
                        ? 'status-pill--done'
                        : 'status-pill--draft'
                    }`}
                  >
                    {currentDensity
                      ? `${currentDensity} g/ml`
                      : 'Sin densidad configurada'}
                  </span>
                </div>

                <div className="density-item__row">
                  <input
                    id={inputId}
                    type="text"
                    inputMode="decimal"
                    className="input-control"
                    value={draftInputs[product.id] ?? ''}
                    onChange={(e) => {
                      setDraftInputs((prev) => ({
                        ...prev,
                        [product.id]: e.target.value,
                      }));
                      if (errorMsg) {
                        setErrors((prev) => ({ ...prev, [product.id]: null }));
                      }
                    }}
                    placeholder="Ej: 0.92 g/ml"
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    className="btn btn--sm btn--primary"
                    onClick={() => void handleSaveOne(product.id, product.name)}
                  >
                    Guardar
                  </button>
                  {currentDensity !== undefined && (
                    <button
                      type="button"
                      className="btn btn--sm btn--secondary"
                      aria-label={`Quitar densidad de ${product.name}`}
                      onClick={() =>
                        void handleClearOne(product.id, product.name)
                      }
                    >
                      Quitar
                    </button>
                  )}
                </div>

                {errorMsg && (
                  <div className="add-qty-panel__error" role="alert">
                    {errorMsg}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
