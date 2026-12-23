import { test, expect } from './fixtures/hass';
import { removeState, setState, useDashboard } from './helpers/homeassistant';

const PUMP = 'switch.e2e_heat_pump';
const BOILER = 'sensor.e2e_boiler';

const CONTENT = `flowchart LR
  HP[Heat pump] --> BOIL[("Boiler<br>{{ states('${BOILER}') }} °C")]`;

let urlPath: string;

test.beforeAll(async () => {
  await setState(PUMP, 'off', { friendly_name: 'E2E heat pump' });
  await setState(BOILER, '58.4', { friendly_name: 'E2E boiler', unit_of_measurement: '°C' });
  urlPath = await useDashboard('card', {
    views: [
      {
        title: 'Mermaid',
        type: 'sections',
        sections: [
          {
            type: 'grid',
            cards: [
              {
                type: 'custom:mermaid-card',
                title: 'Heating',
                content: CONTENT,
                entities: { HP: PUMP, L_HP_BOIL_0: PUMP },
              },
            ],
          },
        ],
      },
    ],
  });
});

test.afterAll(async () => {
  await removeState(PUMP);
  await removeState(BOILER);
});

test('renders live template values and follows the bound entity', async ({ page, consoleErrors }) => {
  await page.goto(`/${urlPath}/0`);
  const card = page.locator('mermaid-card');
  const pump = card.locator('.node[data-id="HP"]');
  const boiler = card.locator('.node[data-id="BOIL"]');
  // Edges are found by Mermaid's data-id; a Mermaid update that moves it must fail here.
  const flow = card.locator('.edgePaths > [data-id="L_HP_BOIL_0"]');
  const pumpFill = () =>
    pump
      .locator('path, rect, polygon')
      .first()
      .evaluate((shape) => (shape as SVGElement).style.fill);

  await expect(boiler).toContainText('58.4 °C', { timeout: 30_000 });
  await expect.poll(pumpFill).toContain('--state-switch-inactive-color');
  await expect(flow).not.toHaveClass(/edge-animation-fast/);

  await setState(BOILER, '61.0', { friendly_name: 'E2E boiler', unit_of_measurement: '°C' });
  await setState(PUMP, 'on', { friendly_name: 'E2E heat pump' });
  await expect(boiler).toContainText('61.0 °C');
  await expect.poll(pumpFill).toContain('--state-switch-active-color');
  await expect(flow).toHaveClass(/edge-animation-fast/);
  // Dashed is not enough: the dashes must move along the edge.
  const offset = () => flow.locator('path:not(.marker)').evaluate((path) => getComputedStyle(path).strokeDashoffset);
  const before = await offset();
  await expect.poll(offset).not.toBe(before);

  await pump.click();
  await expect(page.locator('ha-more-info-dialog')).toContainText('E2E heat pump');
  expect(consoleErrors).toEqual([]);
});

test('the editor lists the diagram nodes for binding', async ({ page }) => {
  await page.goto(`/${urlPath}/0?edit=1`);
  await page.locator('mermaid-card').waitFor();
  await page.locator('hui-card-edit-mode').first().click();
  const editor = page.locator('mermaid-card-editor');
  await expect(editor).toBeVisible({ timeout: 30_000 });

  // One row per binding in the config, and both diagram nodes and their edge on offer.
  await expect(editor.locator('ha-expansion-panel')).toHaveCount(2);
  await expect
    .poll(() =>
      editor.evaluate((element) => (element as unknown as { _nodes: { id: string }[] })._nodes.map((node) => node.id)),
    )
    .toEqual(['HP', 'BOIL', 'L_HP_BOIL_0']);
});

test('a Mermaid another resource put on the page is neither used nor replaced', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { mermaid: unknown }).mermaid = {
      version: 'other',
      initialize: () => undefined,
      render: async () => ({ svg: '<svg><text>other</text></svg>' }),
    };
  });
  await page.goto(`/${urlPath}/0`);
  await expect(page.locator('mermaid-card .node[data-id="BOIL"]')).toContainText('°C', { timeout: 30_000 });
  expect(await page.evaluate(() => (window as unknown as { mermaid: { version: string } }).mermaid.version)).toBe(
    'other',
  );
});
