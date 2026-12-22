import type { InventoryHeader } from '../../types/inventory';
import {
  getCurrentTimeHHMM,
  getTodayIsoDate,
} from '../../utils/inventoryHelpers';

interface HeaderFormProps {
  header: InventoryHeader;
  onChange: (patch: Partial<InventoryHeader>) => void;
}

export function HeaderForm({ header, onChange }: HeaderFormProps) {
  return (
    <section className="card" aria-labelledby="section-datos-title">
      <h2 id="section-datos-title">Datos generales</h2>
      <p className="section-subtitle">
        Encabezado de la Hoja 1. Todos los campos son editables.
      </p>

      <div className="form-stack">
        <div className="field-group">
          <label htmlFor="header-sede">Sede</label>
          <input
            id="header-sede"
            type="text"
            className="input-control"
            value={header.sede}
            onChange={(e) => onChange({ sede: e.target.value })}
            placeholder="ANDARIEGO PRINCIPAL"
          />
        </div>

        <div className="field-group">
          <div className="label-row">
            <label htmlFor="header-fecha">Fecha</label>
            <button
              type="button"
              className="chip-action"
              onClick={() => onChange({ fecha: getTodayIsoDate() })}
            >
              Hoy
            </button>
          </div>
          <input
            id="header-fecha"
            type="date"
            className="input-control"
            value={header.fecha}
            onChange={(e) => onChange({ fecha: e.target.value })}
          />
        </div>

        <div className="field-group">
          <label htmlFor="header-responsable">Responsable (A cargo de)</label>
          <input
            id="header-responsable"
            type="text"
            className="input-control"
            value={header.responsable}
            onChange={(e) => onChange({ responsable: e.target.value })}
            placeholder="Nombre de quien realiza el inventario"
          />
        </div>

        <div className="two-col-grid">
          <div className="field-group">
            <div className="label-row">
              <label htmlFor="header-hora-inicio">Hora de inicio</label>
              <button
                type="button"
                className="chip-action"
                onClick={() => onChange({ horaInicio: getCurrentTimeHHMM() })}
              >
                Ahora
              </button>
            </div>
            <input
              id="header-hora-inicio"
              type="time"
              className="input-control"
              value={header.horaInicio}
              onChange={(e) => onChange({ horaInicio: e.target.value })}
            />
          </div>

          <div className="field-group">
            <div className="label-row">
              <label htmlFor="header-hora-cierre">Hora de cierre</label>
              <button
                type="button"
                className="chip-action"
                onClick={() => onChange({ horaCierre: getCurrentTimeHHMM() })}
              >
                Ahora
              </button>
            </div>
            <input
              id="header-hora-cierre"
              type="time"
              className="input-control"
              value={header.horaCierre}
              onChange={(e) => onChange({ horaCierre: e.target.value })}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
