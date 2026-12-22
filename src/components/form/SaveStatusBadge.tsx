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
        Guardando...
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
        {timeText ? `Guardado ${timeText}` : 'Guardado'}
      </span>
    );
  }

  return (
    <span className="save-badge save-badge--idle" role="status">
      Listo
    </span>
  );
}
