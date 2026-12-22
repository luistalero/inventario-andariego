// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { SUPPLIER_GROUPS } from '../data/inventorySchema';
import {
  deleteInventory,
  listInventories,
  resetDbConnectionForTests,
  setActiveInventoryId,
} from '../db/inventoryDb';

describe('Fase 2 — Flujo completo Mobile First y autoguardado', () => {
  beforeEach(async () => {
    window.scrollTo = vi.fn();
    resetDbConnectionForTests();
    const existing = await listInventories();
    for (const item of existing) {
      await deleteInventory(item.id);
    }
    await setActiveInventoryId(null);
  });

  afterEach(() => {
    cleanup();
  });

  it('permite crear inventario, editar encabezado, registrar/editar cantidades, navegar categorías y recuperar tras recargar', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await screen.findByRole('button', { name: /Iniciar inventario nuevo/i });
    await user.click(
      screen.getByRole('button', { name: /Iniciar inventario nuevo/i }),
    );

    // Encabezado: Sede editable y Responsable
    const sedeInput = await screen.findByLabelText(/^Sede$/i);
    expect(sedeInput).toHaveValue('ANDARIEGO PRINCIPAL');
    await user.clear(sedeInput);
    await user.type(sedeInput, 'ANDARIEGO NORTE');

    const respInput = screen.getByLabelText(/Responsable/i);
    await user.type(respInput, 'Luis Talero');

    // Navegación entre categorías: Siguiente -> Vegetales
    await user.click(screen.getByRole('button', { name: /Siguiente/i }));
    expect(await screen.findByText('VEGETALES')).toBeInTheDocument();

    // Registro de texto libre + acceso rápido de unidad
    const aguacateInput = screen.getByLabelText('Aguacate');
    await user.type(aguacateInput, '4');
    const undButtons = screen.getAllByRole('button', { name: 'und' });
    await user.click(undButtons[0]);
    expect(aguacateInput).toHaveValue('4 und');

    // Edición de cantidad con texto libre
    const cebollaInput = screen.getByLabelText('Cebolla');
    await user.type(cebollaInput, '1/2 kg');
    expect(cebollaInput).toHaveValue('1/2 kg');

    // Acción rápida "No hay" en Corozo (5.º producto de Vegetales: índice 4)
    const corozoNoHay = screen.getAllByRole('button', { name: 'No hay' })[4];
    await user.click(corozoNoHay);
    expect(screen.getByLabelText('Corozo')).toHaveValue('No hay');

    // Esperar a que el autoguardado persista en IndexedDB sin duplicar inventarios
    await waitFor(
      async () => {
        const all = await listInventories();
        expect(all).toHaveLength(1);
        expect(all[0].quantities.veg_aguacate).toBe('4 und');
        expect(all[0].quantities.veg_cebolla).toBe('1/2 kg');
        expect(all[0].quantities.veg_corozo).toBe('No hay');
        expect(all[0].header.sede).toBe('ANDARIEGO NORTE');
      },
      { timeout: 2500 },
    );

    // Simular recarga de la app (unmount + nuevo render)
    unmount();
    render(<App />);

    const continueBtn = await screen.findByRole('button', {
      name: /Continuar último inventario/i,
    });
    await user.click(continueBtn);

    expect(await screen.findByLabelText(/^Sede$/i)).toHaveValue(
      'ANDARIEGO NORTE',
    );
    await user.click(screen.getByRole('button', { name: 'Vegetales' }));
    expect(await screen.findByLabelText('Aguacate')).toHaveValue('4 und');
  });

  it('permite capturar porciones, observaciones, proveedores y 4 productos adicionales sin alterar el catálogo', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(
      await screen.findByRole('button', { name: /Iniciar inventario nuevo/i }),
    );

    // Ir a Porciones
    await user.click(await screen.findByRole('button', { name: 'Porciones' }));
    const gramajeInputs = await screen.findAllByLabelText('Gramaje');
    const porcionesInputs = screen.getAllByLabelText('Porciones');
    await user.type(gramajeInputs[1], '1300 gr'); // Chicharrón
    await user.type(porcionesInputs[0], '317 und'); // Birria

    // Ir a Observaciones
    await user.click(screen.getByRole('button', { name: 'Observaciones' }));
    const obsInput = await screen.findByLabelText('Observaciones');
    await user.type(obsInput, 'Falta cilindro de gas');

    // Ir a Proveedores
    await user.click(screen.getByRole('button', { name: 'Proveedores' }));
    const tomateCheckbox = await screen.findByLabelText('Tomate');
    await user.click(tomateCheckbox);
    expect(tomateCheckbox).toBeChecked();

    // Producto adicional en las 4 filas extras
    const extraInput = screen.getByLabelText('Producto adicional 1');
    await user.type(extraInput, 'Vaso 20 oz');
    const extraCheck = screen.getByLabelText('Marcar producto adicional 1');
    await user.click(extraCheck);
    expect(extraCheck).toBeChecked();

    // Verificar que el catálogo original de proveedores no se modificó
    expect(SUPPLIER_GROUPS).toHaveLength(7);

    await waitFor(
      async () => {
        const all = await listInventories();
        expect(all).toHaveLength(1);
        expect(all[0].portions.por_chicharron.gramaje).toBe('1300 gr');
        expect(all[0].portions.por_birria.porciones).toBe('317 und');
        expect(all[0].observations).toBe('Falta cilindro de gas');
        expect(all[0].supplierChecks.prov_mv_tomate).toBe(true);
        expect(all[0].extraSupplierRows[0]).toEqual({
          id: 'prov_extra_1',
          name: 'Vaso 20 oz',
          checked: true,
        });
      },
      { timeout: 2500 },
    );
  });

  it('exige confirmación explícita antes de reutilizar cantidades de un inventario anterior', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(
      await screen.findByRole('button', { name: /Iniciar inventario nuevo/i }),
    );
    await user.click(await screen.findByRole('button', { name: 'Vegetales' }));
    await user.type(await screen.findByLabelText('Ajo'), '15 Cabezas');

    await waitFor(
      async () => {
        const all = await listInventories();
        expect(all[0]?.quantities.veg_ajo).toBe('15 Cabezas');
      },
      { timeout: 2500 },
    );

    // Volver al inicio
    await user.click(screen.getByRole('button', { name: /Volver al inicio/i }));

    // Clic en "Reutilizar" abre confirmación
    await user.click(
      await screen.findByRole('button', { name: /^Reutilizar$/i }),
    );
    expect(
      await screen.findByRole('dialog'),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /Confirmar y copiar/i }),
    );

    // Debe abrir el nuevo inventario con la cantidad copiada
    await user.click(await screen.findByRole('button', { name: 'Vegetales' }));
    expect(await screen.findByLabelText('Ajo')).toHaveValue('15 Cabezas');

    await waitFor(async () => {
      const all = await listInventories();
      expect(all).toHaveLength(2);
    });
  });

  it('permite marcar y desmarcar productos en SIN PROVEEDOR ASIGNADO y proveedores, persistiendo tras recargar', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await user.click(
      await screen.findByRole('button', { name: /Iniciar inventario nuevo/i }),
    );
    await user.click(await screen.findByRole('button', { name: 'Proveedores' }));

    expect(
      await screen.findByRole('heading', { name: 'OBLIGATORIO COMPRAR' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/por comprar/i)).not.toBeInTheDocument();
    expect(screen.getAllByText('Obligatorio')).toHaveLength(4);

    expect(
      await screen.findByText('SIN PROVEEDOR ASIGNADO'),
    ).toBeInTheDocument();

    const arrozCheckbox = screen.getByLabelText('Arroz');
    const fabCheckbox = screen.getByLabelText('Fab');
    const aceiteCheckbox = screen.getByLabelText('Aceite');

    await user.click(arrozCheckbox);
    await user.click(fabCheckbox);
    await user.click(aceiteCheckbox);

    expect(arrozCheckbox).toBeChecked();
    expect(fabCheckbox).toBeChecked();
    expect(aceiteCheckbox).toBeChecked();

    // Desmarcar Fab de manera independiente
    await user.click(fabCheckbox);
    expect(fabCheckbox).not.toBeChecked();
    expect(arrozCheckbox).toBeChecked();

    await waitFor(
      async () => {
        const all = await listInventories();
        expect(all).toHaveLength(1);
        expect(all[0].supplierChecks.unassigned_mat_arroz).toBe(true);
        expect(all[0].supplierChecks.unassigned_ase_fab).toBe(false);
        expect(all[0].supplierChecks.prov_d1_aceite).toBe(true);
      },
      { timeout: 2500 },
    );

    // Simular recarga completa
    unmount();
    render(<App />);

    await user.click(
      await screen.findByRole('button', {
        name: /Continuar último inventario/i,
      }),
    );
    await user.click(await screen.findByRole('button', { name: 'Proveedores' }));

    expect(await screen.findByLabelText('Arroz')).toBeChecked();
    expect(screen.getByLabelText('Fab')).not.toBeChecked();
    expect(screen.getByLabelText('Aceite')).toBeChecked();
  });
});
