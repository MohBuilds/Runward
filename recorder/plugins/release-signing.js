// Signs Android release builds with the app's own key, never the template's public debug key.
// The key lives outside the repo; its path and passwords come from Gradle properties
// (WRH_UPLOAD_STORE_FILE, WRH_UPLOAD_STORE_PASSWORD, WRH_UPLOAD_KEY_ALIAS, WRH_UPLOAD_KEY_PASSWORD),
// set in ~/.gradle/gradle.properties. Without them a release build fails instead of using the debug key.
// Expo loads config plugins with require(), so this file stays CommonJS.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { withAppBuildGradle } = require("expo/config-plugins");

module.exports = config => withAppBuildGradle(config, result => {
  let gradle = result.modResults.contents;
  if (gradle.includes("WRH_UPLOAD_STORE_FILE")) return result;
  gradle = gradle.replace(/signingConfigs \{\n/, `signingConfigs {
        release {
            if (!project.hasProperty('WRH_UPLOAD_STORE_FILE')) throw new GradleException('Set WRH_UPLOAD_* in ~/.gradle/gradle.properties to sign a release build.')
            storeFile file(WRH_UPLOAD_STORE_FILE)
            storePassword WRH_UPLOAD_STORE_PASSWORD
            keyAlias WRH_UPLOAD_KEY_ALIAS
            keyPassword WRH_UPLOAD_KEY_PASSWORD
        }
`);
  gradle = gradle.replace(/(release \{\n(?:\s*\/\/.*\n)*\s*)signingConfig signingConfigs\.debug/, "$1signingConfig signingConfigs.release");
  result.modResults.contents = gradle;
  return result;
});
