import { DEFAULT_OPTIONS, normalizeOptions } from './logic';
import type { PasswordOptions } from './types';

/**
 * 設定（長さ・文字種）だけをlocalStorageに保存する。
 * 生成したパスワードは保存しない。
 */
export const SETTINGS_KEY = 'password-generator-settings';
export const SCHEMA_VERSION = 4;

interface StoredSettings {
  version: number;
  options: PasswordOptions;
}

function parseOptions(value: unknown): PasswordOptions {
  if (typeof value !== 'object' || value === null) return { ...DEFAULT_OPTIONS };
  const raw = value as Record<string, unknown>;
  const bool = (key: keyof PasswordOptions): boolean =>
    typeof raw[key] === 'boolean' ? (raw[key] as boolean) : (DEFAULT_OPTIONS[key] as boolean);
  return normalizeOptions({
    length: typeof raw.length === 'number' ? raw.length : DEFAULT_OPTIONS.length,
    lowercase: bool('lowercase'),
    uppercase: bool('uppercase'),
    digits: bool('digits'),
    symbols: bool('symbols'),
    // version 1 には記号セットが無いため、欠けていれば標準として移行する
    symbolSet: raw.symbolSet === 'minimal' ? 'minimal' : 'standard',
    // version 2 以前には除外オプションが無いため、欠けていればOFFとして移行する
    excludeAmbiguous: bool('excludeAmbiguous'),
    // version 3 以前には除外文字が無いため、欠けていれば空として移行する
    excludedChars: typeof raw.excludedChars === 'string' ? raw.excludedChars : '',
  });
}

export function loadSettings(): PasswordOptions {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_OPTIONS };
    const parsed = JSON.parse(raw) as Partial<StoredSettings>;
    // version 1（記号セット導入前）・2（除外オプション導入前）・
    // 3（除外文字導入前）も移行して読む。それ以外の未知バージョンは既定値
    const supportedVersions: (number | undefined)[] = [1, 2, 3, SCHEMA_VERSION];
    if (!parsed || typeof parsed !== 'object' || !supportedVersions.includes(parsed.version)) {
      return { ...DEFAULT_OPTIONS };
    }
    return parseOptions(parsed.options);
  } catch {
    return { ...DEFAULT_OPTIONS };
  }
}

export function saveSettings(options: PasswordOptions): void {
  const stored: StoredSettings = { version: SCHEMA_VERSION, options: normalizeOptions(options) };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(stored));
  } catch {
    // 保存できなくても生成自体は続けられるので握りつぶす
  }
}
