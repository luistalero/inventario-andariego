// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { createEmptyInventoryRecord } from '../data/inventorySchema';
import {
  deleteInventory,
  listInventories,
  resetDbConnectionForTests,
  saveInventory,
  setActiveInventoryId,
} from '../db/inventoryDb';

describe('v1.4 Fase 1 — Integración UI del botón + y autoguardado', () => {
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

  it('abre el panel +, suma 2 kg + 500 gr = 2.5 kg, persiste en IndexedDB tras recargar y permite cancelar sin cambios', async () => {
    const inv = createEmptyInventoryRecord('inv-v14-1');
    inv.header.fecha = '2026-12-26';
    inv.quantities.veg_tomate = '2 kg';
    inv.quantities.veg_aguacate = '4 und';
    await saveInventory(inv);

    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await user.click(await screen.findByRole('button', { name: /^Editar$/i }));
    await user.click(await screen.findByRole('button', { name: 'Vegetales' }));

    // 1. Sumar en Tomate: 2 kg + 500 gr = 2.5 kg
    await user.click(
      await screen.findByRole('button', { name: 'Sumar cantidad a Tomate' }),
    );
    expect(screen.getByText(/Actual:/i)).toBeInTheDocument();

    const addInput = screen.getByLabelText('Cantidad adicional');
    await user.type(addInput, '500');

    // Seleccionar unidad compatible "gr" dentro del panel de suma
    const panel = screen.getByRole('region', {
      name: 'Agregar cantidad a Tomate',
    });
    const grBtn = panel.querySelector('button.chip-unit');
    expect(grBtn).toHaveTextContent('gr');
    await user.click(grBtn!);

    await user.click(screen.getByRole('button', { name: 'Confirmar suma' }));

    // El panel se cierra y el campo muestra 2.5 kg
    expect(
      screen.queryByRole('region', { name: 'Agregar cantidad a Tomate' }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('Tomate')).toHaveValue('2.5 kg');

    // 2. Abrir + en Aguacate y cancelar sin modificar el valor
    await user.click(
      screen.getByRole('button', { name: 'Sumar cantidad a Aguacate' }),
    );
    await user.type(screen.getByLabelText('Cantidad adicional'), '10');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByLabelText('Aguacate')).toHaveValue('4 und');

    // Esperar autoguardado en IndexedDB
    await waitFor(
      async () => {
        const all = await listInventories();
        expect(all[0].quantities.veg_tomate).toBe('2.5 kg');
        expect(all[0].quantities.veg_aguacate).toBe('4 und');
      },
      { timeout: 2500 },
    );

    // Simular recarga completa (desmontar y volver a montar)
    unmount();
    render(<App />);

    await user.click(
      await screen.findByRole('button', {
        name: /Continuar último inventario/i,
      }),
    );
    await user.click(await screen.findByRole('button', { name: 'Vegetales' }));

    expect(await screen.findByLabelText('Tomate')).toHaveValue('2.5 kg');
    expect(screen.getByLabelText('Aguacate')).toHaveValue('4 und');
  });

  it('sincroniza la unidad cuando cambia el campo principal de 2 kg a 2 litros con el panel + abierto', async () => {
    const inv = createEmptyInventoryRecord('inv-v14-sync-vol');
    inv.header.fecha = '2026-12-26';
    inv.quantities.mat_aceite = '2 kg';
    await saveInventory(inv);

    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: /^Editar$/i }));
    await user.click(await screen.findByRole('button', { name: 'Materiales' }));

    const aceiteInput = await screen.findByLabelText('Aceite');
    await user.click(
      screen.getByRole('button', { name: 'Sumar cantidad a Aceite' }),
    );

    await user.clear(aceiteInput);
    await user.type(aceiteInput, '2 litros');

    const panel = screen.getByRole('region', {
      name: 'Agregar cantidad a Aceite',
    });
    expect(panel).toHaveTextContent('ml');
    expect(panel).toHaveTextContent('litros');

    await user.type(screen.getByLabelText('Cantidad adicional'), '1');
    expect(panel).toHaveTextContent('+1 litros');
    await user.click(screen.getByRole('button', { name: 'Confirmar suma' }));
    expect(aceiteInput).toHaveValue('3 litros');
  });

  it('bloquea la suma y conserva el valor cuando pasa a No hay o texto libre con el panel + abierto', async () => {
    const inv = createEmptyInventoryRecord('inv-v14-sync-block');
    inv.header.fecha = '2026-12-26';
    inv.quantities.mat_aceite = '2 kg';
    await saveInventory(inv);

    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: /^Editar$/i }));
    await user.click(await screen.findByRole('button', { name: 'Materiales' }));

    const aceiteInput = await screen.findByLabelText('Aceite');
    await user.click(
      screen.getByRole('button', { name: 'Sumar cantidad a Aceite' }),
    );

    await user.clear(aceiteInput);
    await user.type(aceiteInput, 'No hay');

    expect(screen.getByRole('alert')).toHaveTextContent(/No hay/i);
    expect(screen.getByRole('button', { name: 'Confirmar suma' })).toBeDisabled();
    expect(aceiteInput).toHaveValue('No hay');

    await user.clear(aceiteInput);
    await user.type(aceiteInput, 'caja abierta');
    expect(screen.getByRole('alert')).toHaveTextContent(/texto libre/i);
    expect(screen.getByRole('button', { name: 'Confirmar suma' })).toBeDisabled();
    expect(aceiteInput).toHaveValue('caja abierta');
  });

  it('maneja errores consecutivos sin perder el valor anterior ni dejar estados inconsistentes', async () => {
    const inv = createEmptyInventoryRecord('inv-v14-err');
    inv.header.fecha = '2026-12-26';
    inv.quantities.veg_cebolla = '2 kg';
    await saveInventory(inv);

    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: /^Editar$/i }));
    await user.click(await screen.findByRole('button', { name: 'Vegetales' }));

    await user.click(
      await screen.findByRole('button', { name: 'Sumar cantidad a Cebolla' }),
    );

    const addInput = screen.getByLabelText('Cantidad adicional');
    const confirmBtn = screen.getByRole('button', { name: 'Confirmar suma' });

    // Error 1: vacío
    await user.click(confirmBtn);
    expect(screen.getByRole('alert')).toHaveTextContent(/cantidad adicional/i);
    expect(screen.getByLabelText('Cebolla')).toHaveValue('2 kg');

    // Error 2: cero
    await user.type(addInput, '0');
    await user.click(confirmBtn);
    expect(screen.getByRole('alert')).toHaveTextContent(/mayor que 0/i);
    expect(screen.getByLabelText('Cebolla')).toHaveValue('2 kg');

    // Corrección válida después de errores consecutivos
    await user.clear(addInput);
    await user.type(addInput, '1.5');
    await user.click(confirmBtn);
    expect(screen.getByLabelText('Cebolla')).toHaveValue('3.5 kg');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
