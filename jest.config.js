module.exports = {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.js'],
  moduleNameMapper: {
    '^sketch$': '<rootDir>/tests/__mocks__/sketch.js',
    '^sketch-module-web-view$': '<rootDir>/tests/__mocks__/sketch-module-web-view.js',
    '^sketch-module-web-view/remote$': '<rootDir>/tests/__mocks__/sketch-module-web-view.js'
  },
  collectCoverageFrom: [
    'src/core/**/*.js',
    'src/adapters/llm/**/*.js',
    'src/app/**/*.js'
  ],
  coverageThreshold: {
    global: {
      branches: 14,
      functions: 50,
      lines: 24,
      statements: 23
    },
    './src/core/schema.js': {
      branches: 49,
      functions: 68,
      lines: 60,
      statements: 59
    },
    './src/core/extractor.js': {
      branches: 59,
      functions: 82,
      lines: 81,
      statements: 77
    }
  }
}
