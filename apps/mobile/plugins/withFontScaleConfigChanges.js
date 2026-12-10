// Without fontScale/density in configChanges, Android recreates the activity when the person
// changes the system font or display size, which restarts the app's screens (QA-68). React
// Native picks the new scale up itself, so the activity can handle the change in place.
const { withAndroidManifest } = require('expo/config-plugins');

const EXTRA = ['fontScale', 'density', 'fontWeightAdjustment'];

module.exports = function withFontScaleConfigChanges(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    const main = app?.activity?.find((a) => a.$['android:name'] === '.MainActivity');
    if (main) {
      const current = (main.$['android:configChanges'] ?? '').split('|').filter(Boolean);
      main.$['android:configChanges'] = [...new Set([...current, ...EXTRA])].join('|');
    }
    return cfg;
  });
};
