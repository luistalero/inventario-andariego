import {
  INVENTORY_CATEGORIES,
  PORTION_ITEMS,
} from '../../data/inventorySchema';
import type { InventoryRecord } from '../../types/inventory';
import {
  calculateInventoryProgress,
  formatDisplayDate,
} from '../../utils/inventoryHelpers';
import { IconCheckCircle, IconImage } from './Icons';
import { Spinner } from './Spinner';

interface ReviewSectionProps {
  record: InventoryRecord;
  isCompleting?: boolean;
  completionError?: string | null;
  onGoToSection: (sectionId: string) => void;
  onOpenExport: () => void;
  onMarkCompleted: () => void;
  onReopenDraft: () => void;
}

export function ReviewSection({
  record,
  isCompleting = false,
  completionError = null,
  onGoToSection,
  onOpenExport,
  onMarkCompleted,
  onReopenDraft,
}: ReviewSectionProps) {
  const progress = calculateInventoryProgress(record);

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
        {completionError && (
          <div
            role="alert"
            className="feedback-banner feedback-banner--error"
            style={{ marginBottom: '12px' }}
          >
            {completionError}
          </div>
        )}
        <div className="stack-actions">
          <button
            type="button"
            className="btn btn--primary btn--lg"
            onClick={onOpenExport}
          >
            <span className="btn__content">
              <IconImage size={18} />
              <span>Generar hojas PNG (WhatsApp)</span>
            </span>
          </button>
          {record.status === 'draft' ? (
            <button
              type="button"
              className="btn btn--outline btn--lg"
              disabled={isCompleting}
              onClick={onMarkCompleted}
            >
              <span className="btn__content">
                {isCompleting ? (
                  <Spinner size={16} />
                ) : (
                  <IconCheckCircle size={18} />
                )}
                <span>
                  {isCompleting
                    ? 'Finalizando...'
                    : 'Finalizar y marcar como completado'}
                </span>
              </span>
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
        </div>
      </div>
    </section>
  );
}
