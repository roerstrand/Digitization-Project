import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const script = readFileSync(new URL('../scripts/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../css/main.css', import.meta.url), 'utf8');

function isDarkOnLoad({ storedTheme, systemPrefersDark }) {
  let dark = null;
  const matchMedia = query => ({
    matches: query.includes('prefers-color-scheme: dark') && systemPrefersDark,
    addEventListener() {}
  });
  const context = {
    URL,
    location: { href: 'https://example.org/index.html' },
    localStorage: { getItem: () => storedTheme },
    document: {
      documentElement: { lang: 'sv' },
      currentScript: { src: 'https://example.org/scripts/main.js' },
      body: { classList: { toggle: (name, on) => { if (name === 'dark-mode') dark = on; } } },
      getElementById: () => null,
      addEventListener() {}
    },
    matchMedia,
    addEventListener() {}
  };
  context.window = context;
  vm.runInNewContext(script, context);
  return dark;
}

test('theme is light for a first-time visitor whose system prefers dark', () => {
  assert.equal(isDarkOnLoad({ storedTheme: null, systemPrefersDark: true }), false);
});

test('theme is dark for a visitor who has chosen dark mode', () => {
  assert.equal(isDarkOnLoad({ storedTheme: 'on', systemPrefersDark: false }), true);
});

test('scroll reveal observes every element marked reveal in the HTML', () => {
  const [, selector] = script.match(/const revealTargets = document\.querySelectorAll\('([^']+)'\)/);
  assert.ok(selector.split(',').map(s => s.trim()).includes('.reveal'));
});

test('language switch is never hidden by the stylesheet', () => {
  assert.doesNotMatch(css, /#langToggle\s*\{[^}]*display:\s*none/);
});
