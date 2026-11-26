const { withGradleProperties, withProjectBuildGradle } = require('@expo/config-plugins');

const KOTLIN_VERSION = '2.3.0';
const FIREBASE_BOM_VERSION = '34.19.0';

module.exports = function withFirebaseAndroidVersions(config) {
  config = withGradleProperties(config, (config) => {
    for (const key of ['android.kotlinVersion', 'kotlinVersion']) {
      const property = config.modResults.find(
        (item) => item.type === 'property' && item.key === key,
      );

      if (property) {
        property.value = KOTLIN_VERSION;
      } else {
        config.modResults.push({ type: 'property', key, value: KOTLIN_VERSION });
      }
    }

    return config;
  });

  return withProjectBuildGradle(config, (config) => {
    if (config.modResults.language !== 'groovy') {
      throw new Error('Firebase Android version overrides require the Groovy Gradle build file.');
    }

    let contents = config.modResults.contents;
    const kotlinClasspath =
      /classpath\s*\(?\s*['"]org\.jetbrains\.kotlin:kotlin-gradle-plugin(?::[^'"]+)?['"]\s*\)?/;

    if (kotlinClasspath.test(contents)) {
      contents = contents.replace(
        kotlinClasspath,
        `classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:${KOTLIN_VERSION}")`,
      );
    } else {
      const buildscriptStart = contents.indexOf('buildscript {');
      const dependenciesStart = contents.indexOf('dependencies {', buildscriptStart);
      if (buildscriptStart < 0 || dependenciesStart < 0) {
        throw new Error('Could not find buildscript dependencies for the Kotlin Gradle plugin.');
      }
      const insertionPoint = dependenciesStart + 'dependencies {'.length;
      contents =
        contents.slice(0, insertionPoint) +
        `\n        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:${KOTLIN_VERSION}")` +
        contents.slice(insertionPoint);
    }

    const marker = 'apply plugin: "expo-root-project"';
    const firebaseOverride = `project.ext {
  set('react-native', [versions: [firebase: [bom: '${FIREBASE_BOM_VERSION}']]])
}

`;

    if (!contents.includes(marker)) {
      throw new Error('Could not find the Expo root Gradle plugin marker.');
    }

    if (!contents.includes("bom: '" + FIREBASE_BOM_VERSION + "'")) {
      contents = contents.replace(marker, firebaseOverride + marker);
    }

    config.modResults.contents = contents;
    return config;
  });
};
