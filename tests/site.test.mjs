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

function scriptGlobals() {
  const context = {
    URL,
    location: { href: 'https://example.org/index.html' },
    localStorage: { getItem: () => null },
    document: {
      documentElement: { lang: 'sv' },
      currentScript: { src: 'https://example.org/scripts/main.js' },
      body: { classList: { toggle() {} } },
      getElementById: () => null,
      addEventListener() {}
    },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener() {}
  };
  context.window = context;
  vm.runInNewContext(script, context);
  return context;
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

test('srcsetCandidate picks the smallest image at least as wide as needed', () => {
  const { srcsetCandidate } = scriptGlobals();
  const srcset = './a-320.webp 320w, ./a-800.webp 800w, ./a-1600.webp 1600w';
  assert.equal(srcsetCandidate(srcset, 700), './a-800.webp');
  assert.equal(srcsetCandidate(srcset, 2000), './a-1600.webp');
  assert.equal(srcsetCandidate('', 700), '');
});

test('scrollProgress is clamped between 0 and 1 and is 0 on pages without scroll room', () => {
  const { scrollProgress } = scriptGlobals();
  assert.equal(scrollProgress(500, 2000, 1000), 0.5);
  assert.equal(scrollProgress(1500, 2000, 1000), 1);
  assert.equal(scrollProgress(-20, 2000, 1000), 0);
  assert.equal(scrollProgress(0, 800, 1000), 0);
});

test('bandImageList keeps page images first, skips excluded ones and pads with fallbacks', () => {
  const { bandImageList } = scriptGlobals();
  const list = bandImageList(['hero', 'a', 'b'], ['a', 'x', 'y', 'z'], ['hero'], 4);
  assert.deepEqual([...list], ['a', 'b', 'x', 'y']);
});

test('sections get their own photo band and there is no page-wide photo layer', () => {
  assert.match(css, /\.photo-band::before\s*\{[^}]*var\(--band/);
  assert.doesNotMatch(css, /\.ambient\b/);
});

test('buttons use a plain glass material without rotating rims or highlight blobs', () => {
  assert.doesNotMatch(css, /conic-gradient/);
  assert.doesNotMatch(css, /#siteLogo::before/);
});

test('home page leaves room between the stats band and the page menu on narrow screens', () => {
  assert.match(css, /\.stats-strip \+ main#content\.has-toc\s*\{[^}]*padding-top:/);
});
