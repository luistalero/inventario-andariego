interface ObservationsSectionProps {
  value: string;
  onChange: (value: string) => void;
}

export function ObservationsSection({
  value,
  onChange,
}: ObservationsSectionProps) {
  return (
    <section className="card" aria-labelledby="section-obs-title">
      <h2 id="section-obs-title">CUADRO DE OBSERVACIONES</h2>
      <p className="section-subtitle">
        Registra novedades, faltantes urgentes o notas del cierre (Hoja 2).
      </p>

      <div className="field-group" style={{ marginTop: '12px' }}>
        <label htmlFor="inventory-observations">Observaciones</label>
        <textarea
          id="inventory-observations"
          className="input-control textarea-control"
          rows={6}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Escribe aquí cualquier novedad del inventario..."
        />
      </div>
    </section>
  );
}
