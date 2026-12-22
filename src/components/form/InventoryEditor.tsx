import { useEffect, useRef, useState } from 'react';
import {
  INVENTORY_CATEGORIES,
  SPECIAL_FULL_ROW_ITEM,
} from '../../data/inventorySchema';
import type { SaveStatus } from '../../hooks/useInventorySession';
import type { InventoryHeader, InventoryRecord } from '../../types/inventory';
import { calculateInventoryProgress } from '../../utils/inventoryHelpers';
import { CategorySection } from './CategorySection';
import { HeaderForm } from './HeaderForm';
import { ObservationsSection } from './ObservationsSection';
import { PortionsSection } from './PortionsSection';
import { ReviewSection } from './ReviewSection';
import { SaveStatusBadge } from './SaveStatusBadge';
import { SuppliersSection } from './SuppliersSection';

interface EditorSectionTab {
  id: string;
  label: string;
}

const EDITOR_SECTIONS: EditorSectionTab[] = [
  { id: 'datos', label: 'Datos' },
  { id: 'vegetales', label: 'Vegetales' },
  { id: 'desechables', label: 'Desechables' },
  { id: 'chiles', label: 'Chiles' },
  { id: 'materiales', label: 'Materiales' },
  { id: 'implementos_cocina', label: 'Cocina' },
  { id: 'bebidas', label: 'Bebidas' },
  { id: 'implementos_aseo', label: 'Aseo' },
  { id: 'especias', label: 'Especias' },
  { id: 'adobo_preparado', label: 'Adobo' },
  { id: 'porciones', label: 'Porciones' },
  { id: 'observaciones', label: 'Observaciones' },
  { id: 'proveedores', label: 'Proveedores' },
  { id: 'resumen', label: 'Resumen' },
];

interface InventoryEditorProps {
  record: InventoryRecord;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  onBackHome: () => void;
  onUpdateHeader: (patch: Partial<InventoryHeader>) => void;
  onUpdateQuantity: (productId: string, value: string) => void;
  onUpdatePortion: (
    portionId: string,
    field: 'gramaje' | 'porciones',
    value: string,
  ) => void;
  onUpdateObservations: (value: string) => void;
  onToggleSupplierItem: (supplierItemId: string) => void;
  onUpdateExtraSupplierRow: (
    index: number,
    patch: { name?: string; checked?: boolean },
  ) => void;
  onMarkCompleted: () => void;
  onReopenDraft: () => void;
  onOpenExport: () => void;
}

export function InventoryEditor({
  record,
  saveStatus,
  lastSavedAt,
  onBackHome,
  onUpdateHeader,
  onUpdateQuantity,
  onUpdatePortion,
  onUpdateObservations,
  onToggleSupplierItem,
  onUpdateExtraSupplierRow,
  onMarkCompleted,
  onReopenDraft,
  onOpenExport,
}: InventoryEditorProps) {
  const [activeSectionId, setActiveSectionId] = useState<string>('datos');
  const tabsNavRef = useRef<HTMLDivElement | null>(null);

  const currentIndex = EDITOR_SECTIONS.findIndex(
    (s) => s.id === activeSectionId,
  );
  const currentTab = EDITOR_SECTIONS[currentIndex] ?? EDITOR_SECTIONS[0];
  const progress = calculateInventoryProgress(record);

  const goToSection = (sectionId: string) => {
    setActiveSectionId(sectionId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const navEl = tabsNavRef.current;
    if (!navEl) return;
    const activeBtn = navEl.querySelector<HTMLButtonElement>(
      `[data-tab-id="${activeSectionId}"]`,
    );
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeSectionId]);

  const activeCategory = INVENTORY_CATEGORIES.find(
    (c) => c.id === activeSectionId,
  );

  return (
    <div className="app-shell">
      <header className="editor-header">
        <div className="editor-header__top">
          <button
            type="button"
            className="btn-back"
            onClick={onBackHome}
            aria-label="Volver al inicio"
          >
            ← Inicio
          </button>
          <span className="editor-header__title">{currentTab.label}</span>
          <SaveStatusBadge status={saveStatus} lastSavedAt={lastSavedAt} />
        </div>

        <div className="progress-wrap" aria-label="Progreso del inventario">
          <div className="progress-bar">
            <div
              className="progress-bar__fill"
              style={{ width: `${progress.percentage}%` }}
            />
          </div>
          <span className="progress-text">
            {progress.filledProducts}/{progress.totalProducts} prod ·{' '}
            {progress.percentage}%
          </span>
        </div>

        <nav
          ref={tabsNavRef}
          className="category-tabs"
          aria-label="Categorías del inventario"
        >
          {EDITOR_SECTIONS.map((tab) => {
            const isActive = tab.id === activeSectionId;
            return (
              <button
                key={tab.id}
                type="button"
                data-tab-id={tab.id}
                aria-current={isActive ? 'step' : undefined}
                className={`category-tab ${isActive ? 'category-tab--active' : ''}`}
                onClick={() => goToSection(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="app-main app-main--editor">
        {activeSectionId === 'datos' && (
          <HeaderForm header={record.header} onChange={onUpdateHeader} />
        )}

        {activeCategory && (
          <CategorySection
            title={activeCategory.titleLeft}
            subtitle={
              activeCategory.sheetSpan === '1-2'
                ? 'Sección dividida entre Hoja 1 y Hoja 2'
                : 'Hoja 1'
            }
            items={activeCategory.items}
            quantities={record.quantities}
            onQuantityChange={onUpdateQuantity}
          />
        )}

        {activeSectionId === 'adobo_preparado' && (
          <CategorySection
            title="ADOBO PREPARADO"
            subtitle="Producto especial en Hoja 2"
            items={[SPECIAL_FULL_ROW_ITEM]}
            quantities={record.quantities}
            onQuantityChange={onUpdateQuantity}
          />
        )}

        {activeSectionId === 'porciones' && (
          <PortionsSection
            portions={record.portions}
            onChange={onUpdatePortion}
          />
        )}

        {activeSectionId === 'observaciones' && (
          <ObservationsSection
            value={record.observations}
            onChange={onUpdateObservations}
          />
        )}

        {activeSectionId === 'proveedores' && (
          <SuppliersSection
            supplierChecks={record.supplierChecks}
            extraSupplierRows={record.extraSupplierRows}
            onToggleItem={onToggleSupplierItem}
            onUpdateExtraRow={onUpdateExtraSupplierRow}
          />
        )}

        {activeSectionId === 'resumen' && (
          <ReviewSection
            record={record}
            onGoToSection={goToSection}
            onOpenExport={onOpenExport}
            onMarkCompleted={onMarkCompleted}
            onReopenDraft={onReopenDraft}
            onBackHome={onBackHome}
          />
        )}
      </main>

      <footer className="editor-footer">
        <button
          type="button"
          className="btn btn--secondary"
          disabled={currentIndex <= 0}
          onClick={() =>
            currentIndex > 0 && goToSection(EDITOR_SECTIONS[currentIndex - 1].id)
          }
        >
          ← Anterior
        </button>

        {currentIndex < EDITOR_SECTIONS.length - 1 ? (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => goToSection(EDITOR_SECTIONS[currentIndex + 1].id)}
          >
            Siguiente →
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--primary"
            onClick={onBackHome}
          >
            Ir al inicio
          </button>
        )}
      </footer>
    </div>
  );
}
