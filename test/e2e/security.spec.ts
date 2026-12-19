import { test, expect } from './fixtures/hass';
import { useDashboard } from './helpers/homeassistant';

// Diagrams may come from templates or an AI, so markup in labels must stay inert and `click`
// directives must do nothing. On Mermaid 13 both hold even under securityLevel 'loose' (labels are
// SVG text, and `click` never fires in the card's shadow DOM), so this guards the outcome, not the
// card's 'strict' setting.
const CONTENT = [
  'flowchart LR',
  '  A["<img src=x onerror=window.__xss=1>Lamp"] --> B["<b>Hall</b><script>window.__xss=2</script>"]',
  '  click A call xssCall()',
  '  click B href "javascript:window.__xss=4"',
].join('\n');

let urlPath: string;

test.beforeAll(async () => {
  urlPath = await useDashboard('security', {
    views: [{ title: 'Security', cards: [{ type: 'custom:mermaid-card', content: CONTENT }] }],
  });
});

test('labels stay inert and click directives do nothing', async ({ page }) => {
  // A page function for the `click A call xssCall()` directive to reach, were clicks bound.
  await page.addInitScript(() => {
    (window as unknown as { xssCall: () => void }).xssCall = () => {
      (window as unknown as { __xss?: number }).__xss = 3;
    };
  });
  await page.goto(`/${urlPath}/0`);
  const svg = page.locator('mermaid-card svg[aria-roledescription]');
  await expect(svg).toHaveCount(1, { timeout: 30_000 });
  await expect(svg).toContainText('Lamp');
  await expect(svg).toContainText('Hall');

  const unsafe = await svg.evaluate((root) =>
    [...root.querySelectorAll('*')].flatMap((element) => [
      ...(element.localName === 'script' ? ['<script>'] : []),
      ...[...element.attributes]
        .filter((a) => a.name.startsWith('on') || /^\s*javascript:/i.test(a.value))
        .map((a) => `${element.localName}[${a.name}]`),
    ]),
  );
  expect(unsafe).toEqual([]);

  for (const label of ['Lamp', 'Hall']) await svg.locator('.node', { hasText: label }).click();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
});
