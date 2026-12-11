import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

interface SmokeProfileCheck {
  readonly profile: 'smoke' | 'playwright:smoke';
  readonly expectedTransportLabel: string;
}

const CHECKS: readonly SmokeProfileCheck[] = [
  {
    profile: 'smoke',
    expectedTransportLabel: 'HTTP Transport    : fetch (Native Node Fetch)',
  },
  {
    profile: 'playwright:smoke',
    expectedTransportLabel: 'HTTP Transport    : playwright (Playwright APIRequestContext)',
  },
];

const cucumberBin = path.resolve(
  process.cwd(),
  'node_modules',
  '@cucumber',
  'cucumber',
  'bin',
  'cucumber.js'
);

for (const check of CHECKS) {
  console.log(`\n[CI Spec-First Gate] Verifying profile '${check.profile}'...`);
  const result = spawnSync(process.execPath, [cucumberBin, '-p', check.profile], {
    cwd: process.cwd(),
    encoding: 'utf-8',
    env: {
      ...process.env,
      // Point at an guaranteed-unoccupied local port so red-state verification is deterministic
      SUT_BASE_URL: process.env.CI_ABSENT_SUT_URL ?? 'http://127.0.0.1:39999',
    },
  });

  const combinedOutput = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;

  if (result.status === 0) {
    console.error(
      `Expected profile '${check.profile}' to fail in Spec-First Red State against absent SUT, but it exited 0.`
    );
    process.exit(1);
  }

  if (!combinedOutput.includes('[SPEC-FIRST RED STATE]')) {
    console.error(
      `Profile '${check.profile}' failed WITHOUT emitting '[SPEC-FIRST RED STATE]'. Output:\n${combinedOutput}`
    );
    process.exit(1);
  }

  if (!combinedOutput.includes(check.expectedTransportLabel)) {
    console.error(
      `Profile '${check.profile}' did not report expected transport '${check.expectedTransportLabel}'. Output:\n${combinedOutput}`
    );
    process.exit(1);
  }

  if (/Undefined|Ambiguous/i.test(combinedOutput)) {
    console.error(
      `Profile '${check.profile}' contained undefined or ambiguous Gherkin steps:\n${combinedOutput}`
    );
    process.exit(1);
  }

  console.log(
    `[CI Spec-First Gate] PASS: '${check.profile}' emitted clean [SPEC-FIRST RED STATE] via '${check.expectedTransportLabel.trim()}'.`
  );
}

const htmlReport = path.resolve(process.cwd(), 'reports', 'cucumber-report.html');
const jsonReport = path.resolve(process.cwd(), 'reports', 'cucumber-report.json');

if (!fs.existsSync(htmlReport) || !fs.existsSync(jsonReport)) {
  console.error('Expected Cucumber HTML and JSON reports to be generated in reports/.');
  process.exit(1);
}

const reportJson = JSON.parse(fs.readFileSync(jsonReport, 'utf-8')) as unknown[];
if (!Array.isArray(reportJson) || reportJson.length === 0) {
  console.error('Generated reports/cucumber-report.json is empty or invalid.');
  process.exit(1);
}

console.log(
  '\n[CI Spec-First Gate] All static, dual-transport red-state, and HTML/JSON report checks PASSED.'
);
