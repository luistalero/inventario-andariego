import { PORTION_ITEMS } from '../../data/inventorySchema';
import type { PortionValue } from '../../types/inventory';

interface PortionsSectionProps {
  portions: Record<string, PortionValue>;
  onChange: (
    portionId: string,
    field: 'gramaje' | 'porciones',
    value: string,
  ) => void;
}

export function PortionsSection({ portions, onChange }: PortionsSectionProps) {
  return (
    <section className="section-block" aria-label="Porciones">
      <div className="section-banner">
        <div>
          <h2>PORCIONES</h2>
          <p className="section-subtitle">
            Registra gramaje y cantidad de porciones por separado (Hoja 2).
          </p>
        </div>
        <span className="section-counter">{PORTION_ITEMS.length} ítems</span>
      </div>

      <div className="cards-list">
        {PORTION_ITEMS.map((item) => {
          const val = portions[item.id] ?? { gramaje: '', porciones: '' };
          const isFilled =
            val.gramaje.trim().length > 0 || val.porciones.trim().length > 0;

          return (
            <article
              key={item.id}
              className={`product-card ${isFilled ? 'product-card--filled' : ''}`}
            >
              <h3 className="portion-card__title">{item.name}</h3>

              <div className="two-col-grid">
                <div className="field-group">
                  <label htmlFor={`gramaje-${item.id}`}>Gramaje</label>
                  <input
                    id={`gramaje-${item.id}`}
                    type="text"
                    className="input-control"
                    value={val.gramaje}
                    onChange={(e) =>
                      onChange(item.id, 'gramaje', e.target.value)
                    }
                    placeholder="Ej: 1300 gr, 3 kg, - 0 -"
                    autoComplete="off"
                  />
                </div>

                <div className="field-group">
                  <label htmlFor={`porciones-${item.id}`}>Porciones</label>
                  <input
                    id={`porciones-${item.id}`}
                    type="text"
                    className="input-control"
                    value={val.porciones}
                    onChange={(e) =>
                      onChange(item.id, 'porciones', e.target.value)
                    }
                    placeholder="Ej: 55 und, - 0 -"
                    autoComplete="off"
                  />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
