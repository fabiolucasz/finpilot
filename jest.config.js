module.exports = {
  preset: '@react-native/jest-preset',
  transform: {
    '^.+\\.[tj]sx?$': 'babel-jest',
  },
  // Transform all node_modules (needed for Flow files)
  transformIgnorePatterns: [],
  testPathIgnorePatterns: ['/android/', '/ios/'],
};
