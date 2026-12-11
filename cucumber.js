const common = {
  paths: ['features/**/*.feature'],
  requireModule: ['ts-node/register'],
  require: ['src/support/**/*.ts'],
  format: [
    'progress-bar',
    'summary',
    'html:reports/cucumber-report.html',
    'json:reports/cucumber-report.json',
  ],
  formatOptions: {
    snippetInterface: 'async-await',
  },
};

module.exports = {
  default: {
    ...common,
  },
  fetch: {
    ...common,
    worldParameters: {
      httpTransport: 'fetch',
    },
  },
  playwright: {
    ...common,
    worldParameters: {
      httpTransport: 'playwright',
    },
  },
  smoke: {
    ...common,
    tags: '@smoke',
  },
  'playwright:smoke': {
    ...common,
    tags: '@smoke',
    worldParameters: {
      httpTransport: 'playwright',
    },
  },
};
