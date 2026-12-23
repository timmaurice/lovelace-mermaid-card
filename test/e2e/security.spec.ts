import { test, expect } from './fixtures/hass';
import { useDashboard } from './helpers/homeassistant';

// Diagrams may come from templates or an AI, so markup in labels must stay inert and nothing may lead
// or load from outside. On Mermaid 13 labels are SVG text and `click … call` is never bound in the
// card's shadow DOM, whatever the securityLevel. But `click … href` is a plain link and an image node a
// plain image: only the card's 'stricter' keeps those relative.
const CONTENT = [
  'flowchart LR',
  '  A["<img src=x onerror=window.__xss=1>Lamp"] --> B["<b>Hall</b><script>window.__xss=2</script>"]',
  '  click A call xssCall()',
  '  click B href "javascript:window.__xss=4"',
  '  B --> C@{ img: "https://outside.example/px.png", label: "Porch", w: 40, h: 40 }',
  '  B --> D[Outside]',
  '  click D href "https://outside.example/" _blank',
  // Without a scheme these look relative, but a browser reads them as another host.
  '  B --> F@{ img: "//outside.example/px.png", label: "Garden", w: 40, h: 40 }',
  '  B --> G[Network path]',
  '  click G href "//outside.example/" _blank',
  '  B --> E[Energy]',
  '  click E href "/lovelace/energy"',
].join('\n');

let urlPath: string;

test.beforeAll(async () => {
  urlPath = await useDashboard('security', {
    views: [{ title: 'Security', cards: [{ type: 'custom:mermaid-card', content: CONTENT }] }],
  });
});

test('labels stay inert, and links and images stay on this Home Assistant', async ({ page }) => {
  const outside: string[] = [];
  await page.route(/^https?:\/\/outside\.example\//, (route) => {
    outside.push(route.request().url());
    return route.abort();
  });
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
  const hrefs = await svg.locator('[href]').evaluateAll((all) => all.map((element) => element.getAttribute('href')));
  expect(hrefs).toEqual(['/lovelace/energy']);

  for (const label of ['Lamp', 'Hall']) await svg.locator('.node', { hasText: label }).click();
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  expect(outside).toEqual([]);
});
