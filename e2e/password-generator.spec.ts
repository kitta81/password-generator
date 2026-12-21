import { expect, test } from '@playwright/test';

test('タイトルと生成されたパスワードが表示される', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'パスワード生成器' })).toBeVisible();
  const password = await page.getByLabel('生成されたパスワード').textContent();
  // 表示は4文字区切り（16文字 + 区切り3つ）
  expect(password).toMatch(/^\S{4} \S{4} \S{4} \S{4}$/);
});

test('文字種を変えると再生成され、設定は再読み込みしても残る', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('大文字 (A-Z)').uncheck();
  await page.getByLabel('数字 (0-9)').uncheck();
  await page.getByLabel('記号 (!@#$…)').uncheck();
  const password = await page.getByLabel('生成されたパスワード').textContent();
  expect(password).toMatch(/^[a-z]{4} [a-z]{4} [a-z]{4} [a-z]{4}$/);
  // 設定は保存されるが、パスワード自体は保存されない
  await page.reload();
  await expect(page.getByLabel('大文字 (A-Z)')).not.toBeChecked();
  const restored = await page.getByLabel('生成されたパスワード').textContent();
  expect(restored).toMatch(/^[a-z]{4} [a-z]{4} [a-z]{4} [a-z]{4}$/);
});
