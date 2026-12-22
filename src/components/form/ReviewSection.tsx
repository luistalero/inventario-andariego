import {
  INVENTORY_CATEGORIES,
  PORTION_ITEMS,
  SPECIAL_FULL_ROW_ITEM,
} from '../../data/inventorySchema';
import type { InventoryRecord } from '../../types/inventory';
import {
  calculateInventoryProgress,
  formatDisplayDate,
} from '../../utils/inventoryHelpers';

interface ReviewSectionProps {
  record: InventoryRecord;
  onGoToSection: (sectionId: string) => void;
  onOpenExport: () => void;
  onMarkCompleted: () => void;
  onReopenDraft: () => void;
  onBackHome: () => void;
}

export function ReviewSection({
  record,
  onGoToSection,
  onOpenExport,
  onMarkCompleted,
  onReopenDraft,
  onBackHome,
}: ReviewSectionProps) {
  const progress = calculateInventoryProgress(record);
  const adoboFilled =
    (record.quantities[SPECIAL_FULL_ROW_ITEM.id] ?? '').trim().length > 0;

  return (
    <section className="section-block" aria-label="Resumen y revisión">
      <div className="card">
        <div className="card-header-row">
          <h2>Revisión del inventario</h2>
          <span
            className={`status-pill ${
              record.status === 'completed'
                ? 'status-pill--done'
                : 'status-pill--draft'
            }`}
          >
            {record.status === 'completed' ? 'Completado' : 'Borrador'}
          </span>
        </div>

        <div className="summary-meta" style={{ marginTop: '12px' }}>
          <div>
            <span className="meta-label">Sede</span>
            <span className="meta-value">{record.header.sede || '—'}</span>
          </div>
          <div>
            <span className="meta-label">Fecha</span>
            <span className="meta-value">
              {formatDisplayDate(record.header.fecha)}
            </span>
          </div>
          <div>
            <span className="meta-label">Responsable</span>
            <span className="meta-value">
              {record.header.responsable || '—'}
            </span>
          </div>
          <div>
            <span className="meta-label">Horario</span>
            <span className="meta-value">
              {record.header.horaInicio || '--:--'} a{' '}
              {record.header.horaCierre || '--:--'}
            </span>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Avance por sección</h2>
        <p className="section-subtitle">
          Toca cualquier sección para revisar o completar datos faltantes.
        </p>

        <ul className="review-list">
          {INVENTORY_CATEGORIES.map((cat) => {
            const filled = cat.items.filter(
              (item) => (record.quantities[item.id] ?? '').trim().length > 0,
            ).length;
            return (
              <li key={cat.id}>
                <button
                  type="button"
                  className="review-row"
                  onClick={() => onGoToSection(cat.id)}
                >
                  <span>{cat.titleLeft}</span>
                  <span className="review-row__count">
                    {filled}/{cat.items.length}
                  </span>
                </button>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              className="review-row"
              onClick={() => onGoToSection('adobo_preparado')}
            >
              <span>{SPECIAL_FULL_ROW_ITEM.name}</span>
              <span className="review-row__count">
                {adoboFilled ? '1/1' : '0/1'}
              </span>
            </button>
          </li>
          <li>
            <button
              type="button"
              className="review-row"
              onClick={() => onGoToSection('porciones')}
            >
              <span>PORCIONES</span>
              <span className="review-row__count">
                {progress.filledPortions}/{PORTION_ITEMS.length}
              </span>
            </button>
          </li>
          <li>
            <button
              type="button"
              className="review-row"
              onClick={() => onGoToSection('observaciones')}
            >
              <span>OBSERVACIONES</span>
              <span className="review-row__count">
                {record.observations.trim() ? 'Con texto' : 'Vacío'}
              </span>
            </button>
          </li>
          <li>
            <button
              type="button"
              className="review-row"
              onClick={() => onGoToSection('proveedores')}
            >
              <span>PROVEEDORES</span>
              <span className="review-row__count">
                {progress.checkedSuppliers} marcados
              </span>
            </button>
          </li>
        </ul>
      </div>

      <div className="card">
        <div className="stack-actions">
          <button
            type="button"
            className="btn btn--primary btn--lg"
            onClick={onOpenExport}
          >
            Generar hojas PNG (WhatsApp)
          </button>
          {record.status === 'draft' ? (
            <button
              type="button"
              className="btn btn--outline btn--lg"
              onClick={onMarkCompleted}
            >
              Finalizar y marcar como completado
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--outline btn--lg"
              onClick={onReopenDraft}
            >
              Reabrir como borrador
            </button>
          )}
          <button
            type="button"
            className="btn btn--secondary btn--lg"
            onClick={onBackHome}
          >
            Volver al inicio
          </button>
        </div>
      </div>
    </section>
  );
}
