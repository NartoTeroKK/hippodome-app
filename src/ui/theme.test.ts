import { describe, expect, it } from 'vitest';
import { parseThemePref, resolveTheme } from './theme';

describe('parseThemePref', () => {
  it('accepts light/dark, defaults everything else to system', () => {
    expect(parseThemePref('light')).toBe('light');
    expect(parseThemePref('dark')).toBe('dark');
    expect(parseThemePref('system')).toBe('system');
    expect(parseThemePref(null)).toBe('system');
    expect(parseThemePref('bogus')).toBe('system');
  });
});

describe('resolveTheme', () => {
  it('explicit choice wins over OS', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('system follows the OS preference', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
});
