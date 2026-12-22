import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.andariego.inventario',
  appName: 'Inventario Andariego',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
