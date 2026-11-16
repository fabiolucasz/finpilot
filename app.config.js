const appJson = require('./app.json');

module.exports = ({ config }) => {
  const expoConfig = { ...appJson.expo, ...config };

  return {
    ...expoConfig,
    plugins: [
      ...(expoConfig.plugins || []),
      '@react-native-google-signin/google-signin',
    ],
    extra: {
      ...appJson.expo.extra,
      ...config.extra,
    },
  };
};
