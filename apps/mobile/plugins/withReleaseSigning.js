/**
 * Signs release builds with the CGB upload key instead of the shared debug key.
 *
 * The key and its passwords never live in this repo. Put them in the user-level Gradle file
 * (%USERPROFILE%\.gradle\gradle.properties on Windows):
 *
 *   CGB_UPLOAD_STORE_FILE=D:/secrets/cgb-release.jks
 *   CGB_UPLOAD_KEY_ALIAS=cgb-steps
 *   CGB_UPLOAD_STORE_PASSWORD=...
 *   CGB_UPLOAD_KEY_PASSWORD=...
 *
 * Without them a release build stops at signing validation rather than shipping a
 * debug-signed APK; debug builds are unaffected.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// cgb-release-signing';

const SIGNING = `
        release { ${MARK}
            // Left empty when the properties are missing: debug builds still work, and a release
            // build stops at signing validation instead of shipping a debug-signed APK.
            if (project.hasProperty('CGB_UPLOAD_STORE_FILE')) {
                storeFile file(CGB_UPLOAD_STORE_FILE)
                storePassword CGB_UPLOAD_STORE_PASSWORD
                keyAlias CGB_UPLOAD_KEY_ALIAS
                keyPassword CGB_UPLOAD_KEY_PASSWORD
            }
        }`;

function apply(gradle) {
  if (gradle.includes(MARK)) return gradle;
  let out = gradle.replace(/signingConfigs\s*\{/, (m) => `${m}${SIGNING}`);
  // Only the release build type switches keys; debug keeps the debug key.
  out = out.replace(
    /(release\s*\{[^}]*?)signingConfig signingConfigs\.debug/,
    '$1signingConfig signingConfigs.release',
  );
  return out;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (c) => {
    c.modResults.contents = apply(c.modResults.contents);
    return c;
  });
};
module.exports.apply = apply;
