const CODE_BLOCK = [
  '```ts',
  '// The tag below is just a sample inside code: the parser does not touch it,',
  '// because we are inside a fenced block.',
  'const tag = \'<ui-component name="NotAWidget" />\';',
  '',
  'export function aggregate(orders: Order[]): Totals {',
  '  return orders.reduce(',
  '    (acc, order) => ({',
  '      revenue: acc.revenue + order.total,',
  '      count: acc.count + 1,',
  '    }),',
  '    { revenue: 0, count: 0 },',
  '  );',
  '}',
  '```',
].join('\n');

/**
 * Realistic LLM assistant answer used as the streaming scenario:
 * paragraphs, a code block with an escaped <ui-component> inside,
 * two self-closing widgets, a paired component whose children stream
 * letter by letter, and inline markdown (bold / code / link).
 */
export const DEMO_RESPONSE = [
  'Sure — here is your Q4 revenue summary. The numbers came in above forecast, so I have pulled the key figure into a live widget for you. Feel free to click around inside it while the rest of this answer is still printing.',
  '<ui-component name="MetricsCard" props=\'{"revenue": 142500, "growth": 24.8, "currency": "USD"}\' />',
  'If you prefer the raw data, here is the aggregation function that produced the report. Note the tag inside the code block: it is just a sample string — the parser ignores it because it sits inside a fenced block.',
  CODE_BLOCK,
  'I also checked the weather so you can plan your evening after work:',
  '<ui-component name="WeatherWidget" props=\'{"city": "Amsterdam", "temp": 14, "condition": "Cloudy"}\' />',
  'Inline formatting works out of the box too: here is **live bold text**, some `inline code` and a link to the [React documentation](https://react.dev). While a formatting marker is still streaming in, the parser auto-closes it — no raw asterisks or backticks ever flash in the UI.',
  '<ui-component name="Callout" props=\'{"type": "info"}\'>This message is streaming letter by letter inside a custom React component.</ui-component>',
  'That is all for today. You can pause the stream at any moment: already completed widgets will not re-render while the text below keeps printing. Watch the Renders badges.',
].join('\n\n');
