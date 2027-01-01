import { expect, test } from '@playwright/test';
import iam from '../scenarios/01-everyone-is-owner/solution.json' with { type: 'json' };
import policy from '../scenarios/02-guardrails/solution.json' with { type: 'json' };

const SHOTS = 'test-results/screens';
let errors: string[] = [];

test.beforeEach(async ({ page, request }) => {
  await request.post('/api/reset');
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

test('access review: record a finding, fix access and pass', async ({ page, request }) => {
  await page.goto('/');
  await page.screenshot({ path: `${SHOTS}/overview.png`, fullPage: true });
  await page.getByRole('link', { name: 'Open access control' }).click();

  await page.getByRole('button', { name: 'Record finding for ra-04' }).click();
  await page.getByLabel('Problem').selectOption('guest-access');
  await page.getByLabel('Severity').selectOption('critical');
  await page.getByRole('button', { name: 'Save finding' }).click();
  await expect(page.getByRole('tab', { name: 'Findings and changes (1)' })).toBeVisible();

  await page.getByRole('tab', { name: 'Effective access' }).click();
  await page.getByLabel('Choose an identity').selectOption('dimas');
  await expect(
    page.getByRole('heading', { name: /Reachable through .*vm-dev-tools/ }),
  ).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/access.png`, fullPage: true });

  await page.getByRole('tab', { name: 'Check an action' }).click();
  await expect(page.getByText('Allowed', { exact: true })).toBeVisible();

  await page.getByRole('tab', { name: /Role assignments/ }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Remove ra-04' }).click();
  await expect(page.getByRole('button', { name: 'Remove ra-04' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Add role assignment' }).click();
  await page.getByLabel('Identity').selectOption('hana');
  await page.getByRole('combobox', { name: 'Role' }).fill('Reader');
  await page.getByLabel('Scope').selectOption({ label: 'nusantara-pay (management group)' });
  await page.getByRole('button', { name: 'Add assignment', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Role assignments (25)' })).toBeVisible();

  await page.getByRole('button', { name: 'Submit for scoring' }).click();
  await expect(page.getByText('Not passed yet')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/iam.png`, fullPage: true });

  // The rest of the reference solution goes through the API; the UI paths are covered above.
  for (const id of iam.reference.remove.filter((x) => x !== 'ra-04'))
    await request.delete(`/api/iam/assignments/${id}`);
  for (const a of iam.reference.add) await request.post('/api/iam/assignments', { data: a });
  for (const f of iam.findings)
    await request.put('/api/iam/findings', {
      data: { assignmentId: f.assignmentId, category: f.categories[0], severity: f.severity[0] },
    });
  await page.getByRole('button', { name: 'Submit for scoring' }).click();
  await expect(page.getByText('Passed', { exact: true })).toBeVisible();
});

test('guardrails: audit, deny, exempt and pass', async ({ page, request }) => {
  await page.goto('/policies');
  await page.screenshot({ path: `${SHOTS}/policies.png`, fullPage: true });

  await page
    .getByRole('button', { name: 'Assign Storage account public access should be disallowed' })
    .click();
  await page.getByRole('button', { name: 'Assign', exact: true }).click();
  await page.getByRole('tab', { name: 'Assignments (2)' }).click();
  await expect(page.getByRole('row', { name: /Storage account public access/ })).toContainText(
    'stpayprod',
  );
  await page.getByRole('button', { name: 'Move to deny' }).click();
  await expect(page.getByRole('button', { name: 'Move to audit' })).toHaveCount(2);

  await page.getByRole('button', { name: 'Add exemption' }).first().click();
  await page.getByLabel('Scope').selectOption(policy.exemption.scope);
  await page.getByLabel('Reason').fill(policy.exemption.reason);
  await page.getByRole('dialog').getByRole('button', { name: 'Add exemption' }).click();

  await page.getByRole('tab', { name: 'Test deployments' }).click();
  await page.getByRole('button', { name: 'Run all' }).click();
  await expect(page.getByRole('row', { name: /SFTP gateway/ })).toContainText('Allowed');
  await expect(page.getByRole('row', { name: /public blobs/ })).toContainText('Blocked');
  await page.screenshot({ path: `${SHOTS}/deployments.png`, fullPage: true });

  for (const guardrailId of policy.guardrails.slice(1)) {
    const res = await request.post('/api/policy/assignments', {
      data: { guardrailId, scope: policy.scope, mode: 'audit' },
    });
    await request.patch(`/api/policy/assignments/${(await res.json()).id}`, {
      data: { mode: 'deny' },
    });
  }
  await page.getByRole('button', { name: 'Submit for scoring' }).click();
  await expect(page.getByText('Score: 100/100')).toBeVisible();

  await page.getByRole('tab', { name: 'Microsoft library' }).click();
  await page.getByLabel('Search policies').fill('double encryption');
  await expect(page.getByRole('button', { name: /double encryption/i }).first()).toBeVisible();

  await page.getByRole('link', { name: 'Compliance' }).click();
  await expect(page.getByRole('heading', { name: 'Non-compliant resources' })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/compliance.png`, fullPage: true });

  await page.getByRole('link', { name: 'Evidence report' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download Markdown' }).click();
  expect((await download).suggestedFilename()).toBe('evidence-report.md');

  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByText('Open', { exact: true })).toHaveCount(2);
});

test('framework inventory: filter, inspect and export', async ({ page }) => {
  await page.goto('/frameworks');
  await expect(page.getByText('--policy-set-definition')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/frameworks.png` });

  await page.getByRole('tab', { name: /NIST SP 800-53/ }).click();
  await page.getByLabel('Search controls').fill('AC-6(5)');
  await page.getByRole('button', { name: 'AC-6(5)', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Least Privilege: Privileged Accounts')).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('tab', { name: /ISO/ }).click();
  await expect(page.getByRole('tab', { name: /ISO/ })).toHaveAttribute('aria-selected', 'true');
  await page.getByLabel('Coverage').selectOption('sandbox');
  await page.getByRole('button', { name: 'A.8.24', exact: true }).click();
  await expect(dialog.getByText(/In this sandbox/)).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/framework-control.png` });
  await dialog.getByRole('button', { name: 'Close' }).click();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV' }).click();
  expect((await download).suggestedFilename()).toBe('iso-27001-inventory.csv');
});

test('policy editor tests an edited rule', async ({ page }) => {
  await page.goto('/policies/network-no-management-ports');
  await page.getByRole('button', { name: 'Run tests' }).click();
  await expect(page.getByText('Pass', { exact: true })).toHaveCount(14);
  await page.locator('.monaco-editor .view-lines').first().click();
  await page.keyboard.press('Control+a');
  await page.keyboard.insertText(
    '{ "if": { "field": "type", "equals": "none" }, "then": { "effect": "deny" } }',
  );
  // Drop anything Monaco auto-closed after the cursor.
  await page.keyboard.press('Control+Shift+End');
  await page.keyboard.press('Delete');
  await page.getByRole('button', { name: 'Run tests' }).click();
  await expect(page.getByText('Fail', { exact: true })).toHaveCount(7);
  await page.screenshot({ path: `${SHOTS}/editor.png`, fullPage: true });
});

test('the portal refuses injected scripts and outside connections', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const script = document.createElement('script');
    script.textContent = 'window.injected = true';
    document.head.append(script);
    const outside = await fetch('https://example.com').then(
      () => 'connected',
      () => 'blocked',
    );
    return { injected: 'injected' in window, outside };
  });
  expect(result).toEqual({ injected: false, outside: 'blocked' });
  expect(
    errors.every((e) => /Content Security Policy|Fetch API/.test(e)),
    errors.join(),
  ).toBe(true);
  errors = [];
});

test('works on a phone without sideways page scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    '/',
    '/resources',
    '/iam',
    '/policies',
    '/compliance',
    '/frameworks',
    '/report',
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      path,
    ).toBeLessThanOrEqual(390);
  }
});
