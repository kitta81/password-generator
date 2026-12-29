import type { CharsetCounts, DuplicateCounts, PasswordOptions, SymbolSet } from './types';

/** 文字種ごとの文字プール（記号は SYMBOL_SETS で別に持つ）。 */
export const CHARSETS = {
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
} as const;

/**
 * 記号セット。standard は入力しやすい一般的な記号、minimal は
 * 記号の種類を制限するサイトでも通りやすい少なめの記号に絞る。
 */
export const SYMBOL_SETS: Record<SymbolSet, string> = {
  minimal: '!@#$%^&*-_',
  standard: '!@#$%^&*()-_=+[]{};:,.<>?',
};

/**
 * 見間違えやすい紛らわしい文字。除外オプションONのとき全プールから除く。
 * 記号セットには含まれないため、実質は英数字への適用になる。
 */
export const AMBIGUOUS_CHARS = '0O1lI';

export const MIN_LENGTH = 8;
export const MAX_LENGTH = 64;

/** 長さプリセット（ワンタップで切り替える候補）。 */
export const LENGTH_PRESETS = [12, 16, 24] as const;

export const DEFAULT_OPTIONS: PasswordOptions = {
  length: 16,
  lowercase: true,
  uppercase: true,
  digits: true,
  symbols: true,
  symbolSet: 'standard',
  excludeAmbiguous: false,
  excludedChars: '',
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

/**
 * 有効な文字種のプール一覧。全て無効なら小文字にフォールバックする。
 * 除外オプションONのときは紛らわしい文字を、除外文字が指定されていれば
 * その文字も各プールから除く。除外で空になったプールは外し、
 * 全プールが空になる場合は小文字（除外適用後、それも空なら小文字全体）に
 * フォールバックして生成を止めない。
 */
export function selectedCharsets(options: PasswordOptions): string[] {
  const charsets: string[] = [];
  if (options.lowercase) charsets.push(CHARSETS.lowercase);
  if (options.uppercase) charsets.push(CHARSETS.uppercase);
  if (options.digits) charsets.push(CHARSETS.digits);
  if (options.symbols) charsets.push(SYMBOL_SETS[options.symbolSet] ?? SYMBOL_SETS.standard);
  const selected = charsets.length > 0 ? charsets : [CHARSETS.lowercase];
  const excluded = new Set([
    ...(options.excludeAmbiguous ? AMBIGUOUS_CHARS : ''),
    ...(options.excludedChars ?? ''),
  ]);
  if (excluded.size === 0) return selected;
  const filtered = selected
    .map((charset) => [...charset].filter((ch) => !excluded.has(ch)).join(''))
    .filter((charset) => charset.length > 0);
  if (filtered.length > 0) return filtered;
  const fallback = [...CHARSETS.lowercase].filter((ch) => !excluded.has(ch)).join('');
  return [fallback.length > 0 ? fallback : CHARSETS.lowercase];
}

/** 長さを8〜64の整数に丸め、不正な記号セットは標準にする。 */
export function normalizeOptions(options: PasswordOptions): PasswordOptions {
  const length = Number.isFinite(options.length)
    ? Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, Math.round(options.length)))
    : DEFAULT_OPTIONS.length;
  const symbolSet: SymbolSet = options.symbolSet === 'minimal' ? 'minimal' : 'standard';
  // 除外文字は重複を除き、保存が肥大しないよう上限を設ける
  const excludedChars = [...new Set([...(options.excludedChars ?? '')])].slice(0, 128).join('');
  return { ...options, length, symbolSet, excludedChars };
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

/**
 * 同じ設定で指定した件数だけパスワードを生成する。
 * 件数が0以下（または非有限）なら空配列。生成結果は保存・送信しない。
 */
export function generatePasswords(
  options: PasswordOptions,
  count: number,
  randomInt: RandomInt = secureRandomInt,
): string[] {
  if (!Number.isFinite(count) || count <= 0) return [];
  return Array.from({ length: Math.floor(count) }, () => generatePassword(options, randomInt));
}

/**
 * 表示用にパスワードを4文字ごとに半角スペースで区切る。
 * 末尾の余りはそのままにし、末尾へ区切りは付けない。
 * コピー・内訳計算には区切りなしの元のパスワードを使う。
 */
export function groupPassword(password: string): string {
  const groups: string[] = [];
  for (let i = 0; i < password.length; i += 4) {
    groups.push(password.slice(i, i + 4));
  }
  return groups.join(' ');
}

/**
 * 生成結果の文字種ごとの個数を数える。英数字以外は記号として数える
 * （生成される文字は各文字種のプール内だけなので、これで全てを数え切れる）。
 * 個数を表示するためだけに使い、パスワード自体は保存・送信しない。
 */
export function countCharsets(password: string): CharsetCounts {
  const counts: CharsetCounts = { uppercase: 0, lowercase: 0, digits: 0, symbols: 0 };
  for (const ch of password) {
    if (CHARSETS.uppercase.includes(ch)) counts.uppercase += 1;
    else if (CHARSETS.lowercase.includes(ch)) counts.lowercase += 1;
    else if (CHARSETS.digits.includes(ch)) counts.digits += 1;
    else counts.symbols += 1;
  }
  return counts;
}

/**
 * 生成結果に占めるある文字種の割合（%、0〜100）。
 * 呼び出し側で数えた個数と全長を受け取り、文字種カウントを重複させない。
 * 全長0は 0。表示用で、保存・送信はしない。
 */
export function charsetRatioPercent(count: number, totalLength: number): number {
  if (totalLength === 0) return 0;
  return (count / totalLength) * 100;
}

/**
 * 生成結果のユニーク文字数と重複文字数（全長−ユニーク、2回目以降の出現数）を数える。
 * 個数を表示するためだけに使い、パスワード自体は保存・送信しない。
 */
export function countDuplicateCharacters(password: string): DuplicateCounts {
  const chars = [...password];
  const uniqueCharacters = new Set(chars).size;
  return { uniqueCharacters, duplicateCharacters: chars.length - uniqueCharacters };
}

/**
 * 生成結果に含まれる記号の種類数（同じ記号は1種類として数える）。
 * 英数字以外は記号として数える。個数を表示するためだけに使い、
 * パスワード自体は保存・送信しない。
 */
export function countSymbolKinds(password: string): number {
  const kinds = new Set<string>();
  for (const ch of password) {
    if (
      !CHARSETS.uppercase.includes(ch) &&
      !CHARSETS.lowercase.includes(ch) &&
      !CHARSETS.digits.includes(ch)
    ) {
      kinds.add(ch);
    }
  }
  return kinds.size;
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

/**
 * 推定解読時間の前提とする試行速度（回/秒）。
 * 高速なハッシュに対するオフライン総当たりを想定した概算で、
 * 実際の解読時間はハッシュ方式・攻撃者の機材で大きく変わる。
 */
export const CRACK_GUESSES_PER_SECOND = 10_000_000_000;

const YEAR_SECONDS = 365.25 * 24 * 60 * 60;

/** 表示単位（秒数, ラベル）。小さい順。 */
const CRACK_TIME_UNITS: readonly (readonly [number, string])[] = [
  [1, '秒'],
  [60, '分'],
  [60 * 60, '時間'],
  [24 * 60 * 60, '日'],
  [YEAR_SECONDS, '年'],
  [YEAR_SECONDS * 10_000, '万年'],
  [YEAR_SECONDS * 100_000_000, '億年'],
  [YEAR_SECONDS * 1_000_000_000_000, '兆年'],
  [YEAR_SECONDS * 10_000_000_000_000_000, '京年'],
];

/** 値を読みやすく丸める（10未満は小数1桁、それ以上は整数）。 */
function roundCrackTimeValue(value: number): number {
  return value < 10 ? Math.round(value * 10) / 10 : Math.round(value);
}

/**
 * エントロピーの概算から推定解読時間を読みやすい文字列で返す。
 * 平均で探索空間の半分（2^(bits-1)通り）を毎秒 CRACK_GUESSES_PER_SECOND 回
 * 試す前提。桁あふれを避けるため対数で計算し、極端に大きい値は
 * 「約1.7×10^106年」のような指数表記にする。
 */
export function estimateCrackTimeLabel(bits: number): string {
  if (Number.isNaN(bits) || bits === Number.POSITIVE_INFINITY) return '推定不可';
  if (bits <= 0) return '1秒未満';

  const log10Seconds = (bits - 1) * Math.log10(2) - Math.log10(CRACK_GUESSES_PER_SECOND);
  if (log10Seconds < 0) return '1秒未満';

  // 京年の1万倍（10^20年）以上は指数表記にする
  const log10Years = log10Seconds - Math.log10(YEAR_SECONDS);
  if (log10Years >= 20) {
    let exponent = Math.floor(log10Years);
    let mantissa = Math.round(10 ** (log10Years - exponent) * 10) / 10;
    if (mantissa >= 10) {
      mantissa = 1;
      exponent += 1;
    }
    return `約${mantissa.toFixed(1)}×10^${exponent}年`;
  }

  const seconds = 10 ** log10Seconds;
  let unitIndex = 0;
  while (unitIndex + 1 < CRACK_TIME_UNITS.length && seconds >= CRACK_TIME_UNITS[unitIndex + 1][0]) {
    unitIndex += 1;
  }
  let value = roundCrackTimeValue(seconds / CRACK_TIME_UNITS[unitIndex][0]);
  // 丸めで次の単位に達したら繰り上げる（例: 59.6秒 → 約1分）
  while (
    unitIndex + 1 < CRACK_TIME_UNITS.length &&
    value >= CRACK_TIME_UNITS[unitIndex + 1][0] / CRACK_TIME_UNITS[unitIndex][0]
  ) {
    value = roundCrackTimeValue(
      value / (CRACK_TIME_UNITS[unitIndex + 1][0] / CRACK_TIME_UNITS[unitIndex][0]),
    );
    unitIndex += 1;
  }
  return `約${value}${CRACK_TIME_UNITS[unitIndex][1]}`;
}
