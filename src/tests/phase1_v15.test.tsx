// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DensitySettingsModal } from '../components/form/DensitySettingsModal';
import { InventoryEditor } from '../components/form/InventoryEditor';
import { ProductCard } from '../components/form/ProductCard';
import { SuppliersSection } from '../components/form/SuppliersSection';
import { createEmptyInventoryRecord } from '../data/inventorySchema';

describe('v1.5 Fase 1 — Correcciones UX/UI y accesibilidad', () => {
  afterEach(() => {
    cleanup();
  });

  it('oculta los chips inferiores de estados y unidades cuando el panel + está abierto y los restaura al cerrar', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <ProductCard
        item={{
          id: 'veg_aguacate',
          name: 'Aguacate',
          sheet: 1,
          order: 1,
        }}
        value="2 kg"
        onChange={onChange}
      />,
    );

    // Antes de abrir +, están visibles estados y unidades del producto
    expect(
      screen.getByLabelText('Estados rápidos para Aguacate'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Unidades para Aguacate')).toBeInTheDocument();

    // Abrir panel +
    await user.click(
      screen.getByRole('button', { name: 'Sumar cantidad a Aguacate' }),
    );

    expect(
      screen.getByRole('region', { name: 'Agregar cantidad a Aguacate' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText('Estados rápidos para Aguacate'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText('Unidades para Aguacate'),
    ).not.toBeInTheDocument();

    // Las unidades compatibles dentro del panel siguen disponibles y funcionales
    const panelUnits = screen.getByLabelText(
      'Unidades compatibles para sumar a Aguacate',
    );
    expect(panelUnits).toHaveTextContent('gr');
    expect(panelUnits).toHaveTextContent('kg');

    // Al cancelar se restauran los chips inferiores
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(
      screen.getByLabelText('Estados rápidos para Aguacate'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Unidades para Aguacate')).toBeInTheDocument();
  });

  it('muestra pills cortas "Sin configurar" y botones Guardar/Quitar en DensitySettingsModal', async () => {
    const user = userEvent.setup();
    const onSaveDensity = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <DensitySettingsModal
        densities={{ mat_aceite: 0.92 }}
        onSaveDensity={onSaveDensity}
        onClose={onClose}
      />,
    );

    expect(screen.getAllByText('Sin configurar')).toHaveLength(4);
    expect(screen.getByText('0.92 g/ml')).toBeInTheDocument();

    const vinagreInput = screen.getByLabelText('Vinagre');
    await user.type(vinagreInput, '1.01');
    const saveButtons = screen.getAllByRole('button', { name: 'Guardar' });
    await user.click(saveButtons[1]);

    expect(onSaveDensity).toHaveBeenCalledWith('mat_vinagre', 1.01);
  });

  it('usa placeholder corto en filas adicionales de proveedores sin truncar el texto', () => {
    render(
      <SuppliersSection
        supplierChecks={{}}
        extraSupplierRows={[
          { id: 'extra_1', name: '', checked: false },
          { id: 'extra_2', name: '', checked: false },
          { id: 'extra_3', name: '', checked: false },
          { id: 'extra_4', name: '', checked: false },
        ]}
        onToggleItem={vi.fn()}
        onUpdateExtraRow={vi.fn()}
      />,
    );

    expect(screen.getAllByPlaceholderText('Ej: Vaso 20 oz')).toHaveLength(4);
  });

  it('elimina el botón redundante en Resumen manteniendo navegación clara en el editor', async () => {
    window.scrollTo = vi.fn();
    const user = userEvent.setup();
    const onBackHome = vi.fn();
    const record = createEmptyInventoryRecord('inv-v15-review');

    render(
      <InventoryEditor
        record={record}
        liquidDensities={{}}
        saveStatus="saved"
        lastSavedAt={new Date().toISOString()}
        onBackHome={onBackHome}
        onUpdateHeader={vi.fn()}
        onUpdateQuantity={vi.fn()}
        onUpdatePortion={vi.fn()}
        onUpdateObservations={vi.fn()}
        onToggleSupplierItem={vi.fn()}
        onUpdateExtraSupplierRow={vi.fn()}
        onMarkCompleted={vi.fn()}
        onReopenDraft={vi.fn()}
        onOpenExport={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Resumen' }));

    // Solo existe un botón "Volver al inicio" (el del header) y "Ir al inicio" (barra inferior)
    const backButtons = screen.getAllByRole('button', {
      name: /Volver al inicio/i,
    });
    expect(backButtons).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: 'Ir al inicio' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ir al inicio' }));
    expect(onBackHome).toHaveBeenCalledTimes(1);
  });
});
