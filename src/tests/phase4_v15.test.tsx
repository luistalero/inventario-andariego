// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { SeasonalDecor } from '../components/seasonal/SeasonalDecor';
import {
  SEASONAL_PREF_STORAGE_KEY,
  SEASONAL_WELCOME_SESSION_KEY,
  dismissWelcomeForSession,
  isHolidaySeason,
  isWelcomeDismissedForSession,
  readSeasonalPreference,
  resolveSeasonalEnabled,
  writeSeasonalPreference,
} from '../components/seasonal/seasonalUtils';
import {
  deleteInventory,
  listInventories,
  resetDbConnectionForTests,
  setActiveInventoryId,
} from '../db/inventoryDb';

describe('v1.5 Fase 4 — Capa navideña opcional y autolimitada', () => {
  beforeEach(async () => {
    window.scrollTo = vi.fn();
    window.localStorage.clear();
    window.sessionStorage.clear();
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

  it('activa la temporada automáticamente solo del 1 de diciembre al 6 de enero (cruce de año)', () => {
    expect(isHolidaySeason(new Date(2026, 10, 30))).toBe(false); // 30 nov
    expect(isHolidaySeason(new Date(2026, 11, 1))).toBe(true); // 1 dic
    expect(isHolidaySeason(new Date(2026, 11, 31))).toBe(true); // 31 dic
    expect(isHolidaySeason(new Date(2027, 0, 1))).toBe(true); // 1 ene
    expect(isHolidaySeason(new Date(2027, 0, 6))).toBe(true); // 6 ene
    expect(isHolidaySeason(new Date(2027, 0, 7))).toBe(false); // 7 ene

    // Sin preferencia guardada ('auto'), sigue el rango de fechas
    expect(resolveSeasonalEnabled('auto', new Date(2026, 11, 20))).toBe(true);
    expect(resolveSeasonalEnabled('auto', new Date(2026, 6, 15))).toBe(false);
    // Preferencias manuales prevalecen sobre la fecha
    expect(resolveSeasonalEnabled('off', new Date(2026, 11, 20))).toBe(false);
    expect(resolveSeasonalEnabled('on', new Date(2026, 6, 15))).toBe(true);
  });

  it('activa automáticamente en temporada, permite desactivar manualmente y persiste tras reiniciar', async () => {
    const user = userEvent.setup();
    const inSeasonDate = new Date(2026, 11, 26); // 26 dic

    const { unmount, container } = render(<App referenceDate={inSeasonDate} />);

    const toggleBtn = await screen.findByRole('button', {
      name: /Decoración navideña: Activada/i,
    });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelector('.seasonal-decor')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(
      screen.getByText(/Felices fiestas · Modo navideño activo/i),
    ).toBeInTheDocument();

    // Desactivar manualmente durante temporada
    await user.click(toggleBtn);
    expect(
      screen.getByRole('button', {
        name: /Decoración navideña: Desactivada/i,
      }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(container.querySelector('.seasonal-decor')).not.toBeInTheDocument();
    expect(window.localStorage.getItem(SEASONAL_PREF_STORAGE_KEY)).toBe('off');

    // Reiniciar app en temporada: respeta decisión manual
    unmount();
    const remounted = render(<App referenceDate={inSeasonDate} />);
    expect(
      await screen.findByRole('button', {
        name: /Decoración navideña: Desactivada/i,
      }),
    ).toBeInTheDocument();
    expect(
      remounted.container.querySelector('.seasonal-decor'),
    ).not.toBeInTheDocument();
  });

  it('permanece desactivada fuera de temporada y permite activación manual persistente', async () => {
    const user = userEvent.setup();
    const outOfSeasonDate = new Date(2026, 6, 15); // 15 jul

    const { unmount, container } = render(
      <App referenceDate={outOfSeasonDate} />,
    );

    const toggleBtn = await screen.findByRole('button', {
      name: /Decoración navideña: Desactivada/i,
    });
    expect(container.querySelector('.seasonal-decor')).not.toBeInTheDocument();

    // Activar manualmente fuera de temporada
    await user.click(toggleBtn);
    expect(
      screen.getByRole('button', { name: /Decoración navideña: Activada/i }),
    ).toBeInTheDocument();
    expect(container.querySelector('.seasonal-decor')).toBeInTheDocument();
    expect(window.localStorage.getItem(SEASONAL_PREF_STORAGE_KEY)).toBe('on');

    // Reiniciar app fuera de temporada: conserva activación manual
    unmount();
    const remounted = render(<App referenceDate={outOfSeasonDate} />);
    expect(
      await screen.findByRole('button', {
        name: /Decoración navideña: Activada/i,
      }),
    ).toBeInTheDocument();
    expect(
      remounted.container.querySelector('.seasonal-decor'),
    ).toBeInTheDocument();
  });

  it('descarta la bienvenida navideña una sola vez por sesión sin bloquear el inventario', async () => {
    const user = userEvent.setup();
    const inSeasonDate = new Date(2026, 11, 26);

    const { unmount } = render(<App referenceDate={inSeasonDate} />);

    const closeBtn = await screen.findByRole('button', {
      name: 'Ocultar saludo navideño',
    });
    await user.click(closeBtn);

    expect(
      screen.queryByText(/Felices fiestas · Modo navideño activo/i),
    ).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem(SEASONAL_WELCOME_SESSION_KEY)).toBe(
      '1',
    );

    // En la misma sesión no vuelve a mostrarse
    unmount();
    render(<App referenceDate={inSeasonDate} />);
    await screen.findByRole('button', { name: /Iniciar inventario nuevo/i });
    expect(
      screen.queryByText(/Felices fiestas · Modo navideño activo/i),
    ).not.toBeInTheDocument();
  });

  it('pausa las animaciones cuando document.hidden es verdadero y las reanuda al volver', () => {
    let hiddenValue = false;
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => hiddenValue,
    });

    const { container } = render(<SeasonalDecor enabled={true} />);
    const decor = container.querySelector('.seasonal-decor');
    expect(decor).toBeInTheDocument();
    expect(decor).not.toHaveClass('seasonal-decor--paused');

    hiddenValue = true;
    fireEvent(document, new Event('visibilitychange'));
    expect(decor).toHaveClass('seasonal-decor--paused');

    hiddenValue = false;
    fireEvent(document, new Event('visibilitychange'));
    expect(decor).not.toHaveClass('seasonal-decor--paused');
  });

  it('opera sin fallos cuando localStorage o sessionStorage no están disponibles', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });

    expect(readSeasonalPreference()).toBe('auto');
    expect(() => writeSeasonalPreference('on')).not.toThrow();
    expect(() => writeSeasonalPreference('auto')).not.toThrow();
    expect(isWelcomeDismissedForSession()).toBe(false);
    expect(() => dismissWelcomeForSession()).not.toThrow();
  });
});
