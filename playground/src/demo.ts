const CODE_BLOCK = [
  '```ts',
  '// Тег ниже — просто пример внутри кода: парсер его не трогает,',
  '// потому что мы находимся внутри fenced-блока.',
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
 * two self-closing widgets and a paired component whose children
 * stream letter by letter into a custom React component.
 */
export const DEMO_RESPONSE = [
  'Конечно! Вот сводка по выручке за четвёртый квартал. Цифры оказались выше прогноза, поэтому я вынес ключевой показатель в живой виджет — его можно покликать прямо сейчас, пока остаток ответа ещё печатается.',
  '<ui-component name="MetricsCard" props=\'{"revenue": 142500, "growth": 24.8, "currency": "USD"}\' />',
  'Если нужны исходные данные — вот функция агрегации, которая сформировала отчёт. Обратите внимание: тег внутри блока кода — просто пример. Парсер игнорирует его, потому что он находится внутри fenced-блока.',
  CODE_BLOCK,
  'И ещё проверил погоду, чтобы вы могли спланировать вечер после работы:',
  '<ui-component name="WeatherWidget" props=\'{"city": "Amsterdam", "temp": 14, "condition": "Cloudy"}\' />',
  'Форматирование тоже работает из коробки: вот **живой жирный текст**, немного `инлайн-кода` и ссылка на [документацию React](https://react.dev). Пока маркер форматирования не дописан, парсер добивает его сам — сырые звёздочки и бэктики в UI не мигают.',
  '<ui-component name="Callout" props=\'{"type": "info"}\'>Это сообщение стримится по буквам внутри кастомного React-компонента.</ui-component>',
  'Это всё на сегодня. Стрим можно поставить на паузу в любой момент: уже завершённые виджеты не будут перерисовываться, пока текст ниже продолжает печататься. Следите за бейджами «Renders».',
].join('\n\n');
