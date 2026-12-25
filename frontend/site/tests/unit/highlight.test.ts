import { expect, test } from 'vitest';
import { loadHighlighter } from '../../src/lib/highlight';

test('known languages get colour classes and other names give escaped text', async () => {
  const highlight = await loadHighlighter(['ts', 'constructor', 'unknown', null]);
  expect(highlight('const a = 1;', 'ts')).toContain('<span class="t-');
  for (const language of ['constructor', 'unknown', null])
    expect(highlight('<b>', language)).toBe('&lt;b&gt;');
});
