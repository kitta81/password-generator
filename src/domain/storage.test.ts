import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from './logic';
import { SETTINGS_KEY, loadSettings, saveSettings } from './storage';
import type { PasswordOptions } from './types';

const options: PasswordOptions = {
  length: 24,
  lowercase: true,
  uppercase: false,
  digits: true,
  symbols: true,
  symbolSet: 'minimal',
  excludeAmbiguous: true,
  excludedChars: 'xyz',
};

beforeEach(() => {
  localStorage.clear();
});

describe('loadSettings / saveSettings', () => {
  it('保存した設定を読み戻せる', () => {
    saveSettings(options);
    expect(loadSettings()).toEqual(options);
  });

  it('未保存なら既定値を返す', () => {
    expect(loadSettings()).toEqual(DEFAULT_OPTIONS);
  });

  it('壊れたJSONなら既定値を返す', () => {
    localStorage.setItem(SETTINGS_KEY, '{broken');
    expect(loadSettings()).toEqual(DEFAULT_OPTIONS);
  });

  it('JSONとしてnullや数値が保存されていたら既定値を返す', () => {
    localStorage.setItem(SETTINGS_KEY, 'null');
    expect(loadSettings()).toEqual(DEFAULT_OPTIONS);
    localStorage.setItem(SETTINGS_KEY, '123');
    expect(loadSettings()).toEqual(DEFAULT_OPTIONS);
  });

  it('未知のスキーマバージョンなら既定値を返す', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ version: 99, options }));
    expect(loadSettings()).toEqual(DEFAULT_OPTIONS);
  });

  it('不正な値は正規化して読む（長さの丸め・型違いは既定値）', () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        version: 2,
        options: {
          length: 1000,
          lowercase: 'yes',
          uppercase: false,
          digits: true,
          symbols: false,
          symbolSet: 'unknown',
        },
      }),
    );
    expect(loadSettings()).toEqual({
      length: 64,
      lowercase: DEFAULT_OPTIONS.lowercase,
      uppercase: false,
      digits: true,
      symbols: false,
      symbolSet: 'standard',
      excludeAmbiguous: false,
      excludedChars: '',
    });
  });

  it('version 1 の設定は記号セット標準として移行して読む', () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        version: 1,
        options: { length: 20, lowercase: true, uppercase: false, digits: true, symbols: true },
      }),
    );
    expect(loadSettings()).toEqual({
      length: 20,
      lowercase: true,
      uppercase: false,
      digits: true,
      symbols: true,
      symbolSet: 'standard',
      excludeAmbiguous: false,
      excludedChars: '',
    });
  });

  it('version 2 の設定は紛らわしい文字の除外OFFとして移行して読む', () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        version: 2,
        options: {
          length: 20,
          lowercase: true,
          uppercase: true,
          digits: true,
          symbols: false,
          symbolSet: 'minimal',
        },
      }),
    );
    expect(loadSettings()).toEqual({
      length: 20,
      lowercase: true,
      uppercase: true,
      digits: true,
      symbols: false,
      symbolSet: 'minimal',
      excludeAmbiguous: false,
      excludedChars: '',
    });
  });

  it('version 3 の設定は除外文字なしとして移行して読む', () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        version: 3,
        options: {
          length: 20,
          lowercase: true,
          uppercase: true,
          digits: true,
          symbols: false,
          symbolSet: 'minimal',
          excludeAmbiguous: true,
        },
      }),
    );
    expect(loadSettings()).toEqual({
      length: 20,
      lowercase: true,
      uppercase: true,
      digits: true,
      symbols: false,
      symbolSet: 'minimal',
      excludeAmbiguous: true,
      excludedChars: '',
    });
  });

  it('保存するのは設定だけで、パスワードは含めない', () => {
    saveSettings(options);
    const raw = localStorage.getItem(SETTINGS_KEY) ?? '';
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    expect(Object.keys(parsed).sort()).toEqual(['options', 'version']);
    expect(Object.keys(parsed.options as Record<string, unknown>).sort()).toEqual([
      'digits',
      'excludeAmbiguous',
      'excludedChars',
      'length',
      'lowercase',
      'symbolSet',
      'symbols',
      'uppercase',
    ]);
  });
});
