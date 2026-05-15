module.exports = {
  env: {
    es2021: true,
    node: true
  },
  extends: ['eslint:recommended'],
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module'
  },
  globals: {
    NSOpenPanel: 'readonly',
    NSFileHandlingPanelOKButton: 'readonly',
    NSString: 'readonly',
    Image: 'readonly',
    document: 'readonly',
    navigator: 'readonly'
  },
  rules: {
    'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    'no-console': 'off',
    'no-prototype-builtins': 'off'
  },
  overrides: [
    {
      files: ['tests/**/*.js'],
      env: {
        jest: true
      }
    },
    {
      files: ['src/ui/**/*.js', 'src/infra/canvas.js', 'src/core/annotationDrawer.js'],
      env: {
        browser: true
      }
    }
  ]
}
