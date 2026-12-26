import { useMemo, useState } from 'react';
import { getAllPurchaseChecklistGroups } from '../../data/supplierCatalog';
import type { ExtraSupplierRow } from '../../types/inventory';
import { IconChevronDown, IconSearch } from './Icons';

interface SuppliersSectionProps {
  supplierChecks: Record<string, boolean>;
  extraSupplierRows: ExtraSupplierRow[];
  onToggleItem: (supplierItemId: string) => void;
  onUpdateExtraRow: (
    index: number,
    patch: { name?: string; checked?: boolean },
  ) => void;
}

export function SuppliersSection({
  supplierChecks,
  extraSupplierRows,
  onToggleItem,
  onUpdateExtraRow,
}: SuppliersSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<
    Record<string, boolean>
  >({});

  const groups = useMemo(() => getAllPurchaseChecklistGroups(), []);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!normalizedQuery) return groups;
    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) =>
          item.name.toLowerCase().includes(normalizedQuery),
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [groups, normalizedQuery]);

  const toggleGroupCollapse = (groupId: string) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  return (
    <section className="section-block" aria-label="Obligatorio comprar">
      <div className="section-banner">
        <div>
          <h2>OBLIGATORIO COMPRAR</h2>
          <p className="section-subtitle">
            Instrucción para indicar qué productos es obligatorio comprar (Hoja 2
            y catálogo completo).
          </p>
        </div>
      </div>

      <div className="card supplier-search-card">
        <label htmlFor="supplier-search" className="sr-only">
          Buscar producto para comprar
        </label>
        <div className="search-row">
          <div className="search-input-wrap">
            <IconSearch size={17} className="search-input-wrap__icon" />
            <input
              id="supplier-search"
              type="search"
              className="input-control search-input-wrap__field"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar producto o proveedor..."
            />
          </div>
          {searchQuery && (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => setSearchQuery('')}
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      <div className="cards-list">
        {filteredGroups.map((group) => {
          const groupCheckedCount = group.items.filter(
            (item) => supplierChecks[item.id],
          ).length;
          const isCollapsed =
            !normalizedQuery && Boolean(collapsedGroups[group.id]);

          return (
            <article key={group.id} className="card supplier-card">
              <button
                type="button"
                className="supplier-card__toggle"
                aria-expanded={!isCollapsed}
                onClick={() => toggleGroupCollapse(group.id)}
              >
                <span className="supplier-card__title">{group.name}</span>
                <span className="supplier-card__meta">
                  <span className="supplier-card__badge">
                    {groupCheckedCount}/{group.items.length}
                  </span>
                  <span
                    className={`supplier-card__chevron ${isCollapsed ? 'supplier-card__chevron--collapsed' : ''}`}
                    aria-hidden="true"
                  >
                    <IconChevronDown size={16} />
                  </span>
                </span>
              </button>

              {!isCollapsed && (
                <div className="checklist">
                  {group.items.map((item) => {
                    const checked = Boolean(supplierChecks[item.id]);
                    return (
                      <label
                        key={item.id}
                        className={`check-row ${checked ? 'check-row--checked' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleItem(item.id)}
                        />
                        <span className="check-row__label">{item.name}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </article>
          );
        })}

        {filteredGroups.length === 0 && (
          <div className="card empty-state">
            <span className="empty-state__icon" aria-hidden="true">
              <IconSearch size={22} />
            </span>
            <p className="empty-state__title">
              No se encontraron productos para &ldquo;{searchQuery}&rdquo;.
            </p>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => setSearchQuery('')}
            >
              Mostrar todos
            </button>
          </div>
        )}

        <article className="card supplier-card">
          <div className="card-header-row">
            <h3 className="supplier-card__title">
              PRODUCTOS ADICIONALES (4 FILAS)
            </h3>
          </div>
          <p className="section-subtitle">
            Registra productos imprevistos obligatorios de comprar sin modificar
            el catálogo original.
          </p>

          <div className="extra-rows-list">
            {extraSupplierRows.map((row, index) => (
              <div key={row.id} className="extra-row">
                <input
                  type="text"
                  aria-label={`Producto adicional ${index + 1}`}
                  className="input-control extra-row__input"
                  value={row.name}
                  onChange={(e) =>
                    onUpdateExtraRow(index, { name: e.target.value })
                  }
                  placeholder="Ej: Vaso 20 oz"
                />
                <label className="extra-row__check">
                  <input
                    type="checkbox"
                    aria-label={`Marcar producto adicional ${index + 1}`}
                    checked={row.checked}
                    onChange={(e) =>
                      onUpdateExtraRow(index, { checked: e.target.checked })
                    }
                  />
                  <span>Obligatorio</span>
                </label>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
