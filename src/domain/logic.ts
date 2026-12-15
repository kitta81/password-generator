import type { PasswordOptions } from './types';

/** 文字種ごとの文字プール。記号は入力しやすい一般的なものに絞る。 */
export const CHARSETS = {
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>?',
} as const;

export const MIN_LENGTH = 8;
export const MAX_LENGTH = 64;

export const DEFAULT_OPTIONS: PasswordOptions = {
  length: 16,
  lowercase: true,
  uppercase: true,
  digits: true,
  symbols: true,
};

/** 0以上maxExclusive未満の整数を返す乱数。テストでは決定的な関数を注入する。 */
export type RandomInt = (maxExclusive: number) => number;

/**
 * crypto.getRandomValues を使った偏りのない乱数。
 * 剰余の偏りを避けるため、範囲外の値は棄却して引き直す。
 */
export function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buffer = new Uint32Array(1);
  let value: number;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);
  return value % maxExclusive;
}

/** 有効な文字種のプール一覧。全て無効なら小文字にフォールバックする。 */
export function selectedCharsets(options: PasswordOptions): string[] {
  const charsets: string[] = [];
  if (options.lowercase) charsets.push(CHARSETS.lowercase);
  if (options.uppercase) charsets.push(CHARSETS.uppercase);
  if (options.digits) charsets.push(CHARSETS.digits);
  if (options.symbols) charsets.push(CHARSETS.symbols);
  return charsets.length > 0 ? charsets : [CHARSETS.lowercase];
}

/** 長さを8〜64の整数に丸める。不正な値は既定値にする。 */
export function normalizeOptions(options: PasswordOptions): PasswordOptions {
  const length = Number.isFinite(options.length)
    ? Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, Math.round(options.length)))
    : DEFAULT_OPTIONS.length;
  return { ...options, length };
}

/**
 * パスワードを生成する。
 * 有効な各文字種から最低1文字含め、残りは全プールから選び、最後にシャッフルする。
 */
export function generatePassword(
  options: PasswordOptions,
  randomInt: RandomInt = secureRandomInt,
): string {
  const { length } = normalizeOptions(options);
  const charsets = selectedCharsets(options);
  const pool = charsets.join('');

  const chars: string[] = charsets.map((charset) => charset[randomInt(charset.length)]);
  while (chars.length < length) {
    chars.push(pool[randomInt(pool.length)]);
  }

  // Fisher-Yatesシャッフル（保証分の位置が偏らないように）
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

/** エントロピーの概算（ビット）。長さ×log2(文字プールサイズ)。 */
export function estimateEntropyBits(options: PasswordOptions): number {
  const { length } = normalizeOptions(options);
  const poolSize = selectedCharsets(options).reduce((sum, charset) => sum + charset.length, 0);
  return length * Math.log2(poolSize);
}

/** エントロピーの概算から強度の段階表示を返す。 */
export function strengthLabel(bits: number): string {
  if (bits < 40) return '弱い';
  if (bits < 60) return '普通';
  if (bits < 80) return '強い';
  return '非常に強い';
}
