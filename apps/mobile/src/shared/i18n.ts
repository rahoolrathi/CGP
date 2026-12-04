import {
  defaultLanguage,
  defaultNamespace,
  isRtl,
  resolveLanguage,
  resources,
  type Language,
} from '@cgb/i18n';
import { palette } from '@cgb/ui-tokens';
import { reloadAppAsync } from 'expo';
import * as SystemUI from 'expo-system-ui';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { useSyncExternalStore } from 'react';
import { I18nManager } from 'react-native';
import { preferences } from './storage';

const initialLanguage = resolveLanguage(
  preferences.get('language') ?? getLocales()[0]?.languageCode,
);

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: defaultLanguage,
  defaultNS: defaultNamespace,
  interpolation: { escapeValue: false },
});

I18nManager.allowRTL(true);
I18nManager.forceRTL(isRtl(initialLanguage));

/** The language being switched to while the app gets ready to restart, else null. */
let switchingTo: Language | null = null;
const switchListeners = new Set<() => void>();

export function useLanguageSwitch(): Language | null {
  return useSyncExternalStore(
    (listener) => {
      switchListeners.add(listener);
      return () => switchListeners.delete(listener);
    },
    () => switchingTo,
  );
}

/** Long enough for the switch screen to fade in and be read before the restart. */
const SWITCH_HOLD_MS = 900;

export async function changeLanguage(language: Language) {
  const rtl = isRtl(language);
  if (I18nManager.isRTL === rtl) {
    preferences.set('language', language);
    await i18n.changeLanguage(language);
    return;
  }
  if (switchingTo) return;

  // Flipping the layout direction needs a restart: cover it with a branded switch screen
  // that runs straight into the launch splash.
  switchingTo = language;
  switchListeners.forEach((listener) => listener());
  preferences.set('language', language);
  I18nManager.forceRTL(rtl);
  await new Promise((resolve) => setTimeout(resolve, SWITCH_HOLD_MS));
  // The window shows through for a moment during the restart; keep it brand maroon.
  await SystemUI.setBackgroundColorAsync(palette.maroon500).catch(() => undefined);
  await reloadAppAsync('Layout direction changed');
}

export function currentLanguage(): Language {
  return resolveLanguage(i18n.language);
}

export default i18n;
