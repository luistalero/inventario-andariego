import { useEffect, useRef, useState } from 'react';
import { INVENTORY_CATEGORIES } from '../../data/inventorySchema';
import type { SaveStatus } from '../../hooks/useInventorySession';
import type {
  InventoryHeader,
  InventoryRecord,
  LiquidDensitiesConfig,
} from '../../types/inventory';
import { calculateInventoryProgress } from '../../utils/inventoryHelpers';
import { SeasonalDecor } from '../seasonal/SeasonalDecor';
import { CategorySection } from './CategorySection';
import { HeaderForm } from './HeaderForm';
import { IconArrowLeft, IconArrowRight, IconChevronLeft } from './Icons';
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
  { id: 'porciones', label: 'Porciones' },
  { id: 'observaciones', label: 'Observaciones' },
  { id: 'proveedores', label: 'Proveedores' },
  { id: 'resumen', label: 'Resumen' },
];

interface InventoryEditorProps {
  record: InventoryRecord;
  liquidDensities: LiquidDensitiesConfig;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  seasonalEnabled?: boolean;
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
  isCompleting?: boolean;
  completionError?: string | null;
  onMarkCompleted: () => void;
  onReopenDraft: () => void;
  onOpenExport: () => void;
}

export function InventoryEditor({
  record,
  liquidDensities,
  saveStatus,
  lastSavedAt,
  seasonalEnabled = false,
  isCompleting = false,
  completionError = null,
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
      <header
        className={`editor-header ${seasonalEnabled ? 'seasonal-host' : ''}`}
      >
        <SeasonalDecor enabled={seasonalEnabled} />
        <div className="editor-header__top">
          <button
            type="button"
            className="btn-back"
            onClick={onBackHome}
            aria-label="Volver al inicio"
          >
            <span className="btn__content">
              <IconArrowLeft size={16} />
              <span>Inicio</span>
            </span>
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
            liquidConversions={record.liquidConversions}
            liquidDensities={liquidDensities}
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
            isCompleting={isCompleting}
            completionError={completionError}
            onGoToSection={goToSection}
            onOpenExport={onOpenExport}
            onMarkCompleted={onMarkCompleted}
            onReopenDraft={onReopenDraft}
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
          <span className="btn__content">
            <IconChevronLeft size={16} />
            <span>Anterior</span>
          </span>
        </button>

        {currentIndex < EDITOR_SECTIONS.length - 1 ? (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => goToSection(EDITOR_SECTIONS[currentIndex + 1].id)}
          >
            <span className="btn__content">
              <span>Siguiente</span>
              <IconArrowRight size={16} />
            </span>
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
