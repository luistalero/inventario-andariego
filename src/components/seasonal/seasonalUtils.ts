export type SeasonalPreference = 'auto' | 'on' | 'off';

export const SEASONAL_PREF_STORAGE_KEY = 'andariego_seasonal_decor';
export const SEASONAL_WELCOME_SESSION_KEY =
  'andariego_holiday_welcome_dismissed';

/**
 * Devuelve true entre el 1 de diciembre y el 6 de enero (inclusive),
 * considerando el cambio de año y usando la fecha local del dispositivo.
 */
export function isHolidaySeason(date: Date = new Date()): boolean {
  const month = date.getMonth(); // 0 = enero, 11 = diciembre
  const day = date.getDate();

  if (month === 11 && day >= 1 && day <= 31) {
    return true;
  }
  if (month === 0 && day >= 1 && day <= 6) {
    return true;
  }
  return false;
}

export function readSeasonalPreference(): SeasonalPreference {
  try {
    const raw = window.localStorage.getItem(SEASONAL_PREF_STORAGE_KEY);
    if (raw === 'on' || raw === 'off') {
      return raw;
    }
    return 'auto';
  } catch {
    return 'auto';
  }
}

export function writeSeasonalPreference(pref: SeasonalPreference): void {
  try {
    if (pref === 'auto') {
      window.localStorage.removeItem(SEASONAL_PREF_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SEASONAL_PREF_STORAGE_KEY, pref);
    }
  } catch {
    // Ignorar errores de almacenamiento si el navegador restringe localStorage
  }
}

/**
 * Resuelve si la decoración debe mostrarse:
 * - 'on': siempre activa (incluso fuera de temporada)
 * - 'off': siempre desactivada (respeta decisión manual en temporada)
 * - 'auto' (sin preferencia guardada): activa solo del 1 dic al 6 ene
 */
export function resolveSeasonalEnabled(
  pref: SeasonalPreference,
  date: Date = new Date(),
): boolean {
  if (pref === 'on') return true;
  if (pref === 'off') return false;
  return isHolidaySeason(date);
}

export function isWelcomeDismissedForSession(): boolean {
  try {
    return window.sessionStorage.getItem(SEASONAL_WELCOME_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissWelcomeForSession(): void {
  try {
    window.sessionStorage.setItem(SEASONAL_WELCOME_SESSION_KEY, '1');
  } catch {
    // Ignorar errores de sessionStorage
  }
}
