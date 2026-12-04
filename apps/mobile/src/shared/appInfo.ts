import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** App version and build from app.json, plus the Android version. No personal data. */
export const appInfo = {
  version: Constants.expoConfig?.version ?? '0.0.0',
  build: String(Constants.expoConfig?.android?.versionCode ?? 1),
  os: `${Platform.OS} ${String(Platform.Version)}`,
};
