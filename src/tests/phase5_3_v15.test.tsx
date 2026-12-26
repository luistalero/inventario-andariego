// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import {
  deleteInventory,
  listInventories,
  resetDbConnectionForTests,
  setActiveInventoryId,
} from '../db/inventoryDb';

describe('v1.5 Fase 5.3 — Loading inicial con logo, skeleton y transición', () => {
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
    vi.restoreAllMocks();
    cleanup();
  });

  it('muestra logo, spinner y skeleton al iniciar, transiciona a Inicio y no reaparece al navegar', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    // 1. La pantalla inicial de carga es perceptible de inmediato (no oculta por delay)
    const bootRegion = screen.getByRole('status', {
      name: 'Iniciando Inventario Andariego',
    });
    expect(bootRegion).toBeInTheDocument();
    expect(screen.getByAltText('Logo Andariego')).toBeInTheDocument();
    expect(screen.getByText('Preparando tus inventarios...')).toBeInTheDocument();
    expect(container.querySelector('.boot-skeleton')).toBeInTheDocument();
    expect(container.querySelector('.ui-spinner')).toBeInTheDocument();

    // 2. Transiciona a Inicio y habilita controles
    const startBtn = await screen.findByRole(
      'button',
      { name: /Iniciar inventario nuevo/i },
      { timeout: 2000 },
    );
    expect(startBtn).toBeEnabled();
    expect(
      screen.queryByRole('status', {
        name: 'Iniciando Inventario Andariego',
      }),
    ).not.toBeInTheDocument();

    // 3. Navegar al editor y volver a Inicio no vuelve a mostrar el loading inicial
    await user.click(startBtn);
    await screen.findByLabelText('Sede');
    await user.click(screen.getByRole('button', { name: 'Volver al inicio' }));
    await screen.findByRole('button', { name: /Iniciar inventario nuevo/i });

    expect(
      screen.queryByRole('status', {
        name: 'Iniciando Inventario Andariego',
      }),
    ).not.toBeInTheDocument();
  });
});
