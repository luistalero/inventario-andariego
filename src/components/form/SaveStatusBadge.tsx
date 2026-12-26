import type { SaveStatus } from '../../hooks/useInventorySession';
import { formatSavedTime } from '../../utils/inventoryHelpers';

interface SaveStatusBadgeProps {
  status: SaveStatus;
  lastSavedAt: string | null;
}

export function SaveStatusBadge({ status, lastSavedAt }: SaveStatusBadgeProps) {
  if (status === 'saving') {
    return (
      <span className="save-badge save-badge--saving" role="status">
        <span className="save-badge__dot" aria-hidden="true" />
        <span>Guardando...</span>
      </span>
    );
  }

  if (status === 'error') {
    return (
      <span className="save-badge save-badge--error" role="status">
        Error al guardar
      </span>
    );
  }

  if (status === 'saved') {
    const timeText = formatSavedTime(lastSavedAt);
    return (
      <span className="save-badge save-badge--saved" role="status">
        <svg
          className="save-badge__check"
          width="12"
          height="12"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3.5 8.5L6.5 11.5L12.5 4.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>{timeText ? `Guardado ${timeText}` : 'Guardado'}</span>
      </span>
    );
  }

  return (
    <span className="save-badge save-badge--idle" role="status">
      Listo
    </span>
  );
}
