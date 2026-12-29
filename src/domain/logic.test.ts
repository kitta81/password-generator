import { describe, expect, it } from 'vitest';
import {
  CHARSETS,
  SYMBOL_SETS,
  CRACK_GUESSES_PER_SECOND,
  DEFAULT_OPTIONS,
  MAX_LENGTH,
  MIN_LENGTH,
  charsetRatioPercent,
  countCharsets,
  countDuplicateCharacters,
  countSymbolKinds,
  estimateCrackTimeLabel,
  estimateEntropyBits,
  generatePassword,
  generatePasswords,
  groupPassword,
  normalizeOptions,
  secureRandomInt,
  selectedCharsets,
  strengthLabel,
} from './logic';
import type { PasswordOptions } from './types';

/** 常に0を返す決定的な乱数。生成結果の検証用。 */
const zeroRandom = () => 0;

/** 決定的な疑似乱数（線形合同法）。分布の偏りなく文字が混ざることの確認用。 */
function seededRandom(seed: number) {
  let state = seed;
  return (maxExclusive: number) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state % maxExclusive;
  };
}

const allOn: PasswordOptions = {
  length: 16,
  lowercase: true,
  uppercase: true,
  digits: true,
  symbols: true,
  symbolSet: 'standard',
  excludeAmbiguous: false,
  excludedChars: '',
};

describe('selectedCharsets', () => {
  it('有効な文字種だけを返す', () => {
    expect(selectedCharsets({ ...allOn, uppercase: false, symbols: false })).toEqual([
      CHARSETS.lowercase,
      CHARSETS.digits,
    ]);
  });

  it('全て無効なら小文字にフォールバックする', () => {
    expect(
      selectedCharsets({
        length: 16,
        lowercase: false,
        uppercase: false,
        digits: false,
        symbols: false,
        symbolSet: 'standard',
        excludeAmbiguous: false,
        excludedChars: '',
      }),
    ).toEqual([CHARSETS.lowercase]);
  });
});

describe('normalizeOptions', () => {
  it('長さを8〜64に丸める', () => {
    expect(normalizeOptions({ ...allOn, length: 1 }).length).toBe(MIN_LENGTH);
    expect(normalizeOptions({ ...allOn, length: 1000 }).length).toBe(MAX_LENGTH);
    expect(normalizeOptions({ ...allOn, length: 16.6 }).length).toBe(17);
  });

  it('数値でない長さは既定値にする', () => {
    expect(normalizeOptions({ ...allOn, length: Number.NaN }).length).toBe(DEFAULT_OPTIONS.length);
  });
});

describe('generatePassword', () => {
  it('指定した長さのパスワードを生成する', () => {
    expect(generatePassword({ ...allOn, length: 8 }, seededRandom(1))).toHaveLength(8);
    expect(generatePassword({ ...allOn, length: 64 }, seededRandom(1))).toHaveLength(64);
  });

  it('長さが範囲外でも8〜64に丸めて生成する', () => {
    expect(generatePassword({ ...allOn, length: 2 }, seededRandom(1))).toHaveLength(MIN_LENGTH);
    expect(generatePassword({ ...allOn, length: 500 }, seededRandom(1))).toHaveLength(MAX_LENGTH);
  });

  it('有効な文字種の文字だけを使う', () => {
    const password = generatePassword(
      {
        length: 32,
        lowercase: true,
        uppercase: false,
        digits: true,
        symbols: false,
        symbolSet: 'standard',
        excludeAmbiguous: false,
        excludedChars: '',
      },
      seededRandom(42),
    );
    expect(password).toMatch(/^[a-z0-9]+$/);
  });

  it('有効な各文字種から最低1文字含める', () => {
    // 乱数が常に0でも保証が崩れないこと
    const password = generatePassword(allOn, zeroRandom);
    expect(password).toMatch(/[a-z]/);
    expect(password).toMatch(/[A-Z]/);
    expect(password).toMatch(/[0-9]/);
    expect([...password].some((ch) => SYMBOL_SETS.standard.includes(ch))).toBe(true);
  });

  it('全ての文字種が無効でも小文字で生成する', () => {
    const password = generatePassword(
      {
        length: 12,
        lowercase: false,
        uppercase: false,
        digits: false,
        symbols: false,
        symbolSet: 'standard',
        excludeAmbiguous: false,
        excludedChars: '',
      },
      seededRandom(7),
    );
    expect(password).toMatch(/^[a-z]{12}$/);
  });

  it('乱数が違えば結果も変わりうる', () => {
    const a = generatePassword(allOn, seededRandom(1));
    const b = generatePassword(allOn, seededRandom(2));
    expect(a).not.toBe(b);
  });
});

describe('secureRandomInt', () => {
  it('0以上max未満の整数を返す', () => {
    for (let i = 0; i < 200; i += 1) {
      const value = secureRandomInt(10);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(10);
    }
  });

  it('maxが1なら常に0を返す', () => {
    expect(secureRandomInt(1)).toBe(0);
  });
});

describe('estimateEntropyBits', () => {
  it('長さ×log2(文字プールサイズ)で概算する', () => {
    const poolSize =
      CHARSETS.lowercase.length +
      CHARSETS.uppercase.length +
      CHARSETS.digits.length +
      SYMBOL_SETS.standard.length;
    expect(estimateEntropyBits(allOn)).toBeCloseTo(16 * Math.log2(poolSize));
  });

  it('長くするほど・文字種が多いほど大きくなる', () => {
    expect(estimateEntropyBits({ ...allOn, length: 32 })).toBeGreaterThan(
      estimateEntropyBits(allOn),
    );
    expect(estimateEntropyBits({ ...allOn, symbols: false })).toBeLessThan(
      estimateEntropyBits(allOn),
    );
  });
});

describe('strengthLabel', () => {
  it('エントロピーに応じて段階表示する', () => {
    expect(strengthLabel(20)).toBe('弱い');
    expect(strengthLabel(50)).toBe('普通');
    expect(strengthLabel(70)).toBe('強い');
    expect(strengthLabel(100)).toBe('非常に強い');
  });
});

describe('estimateCrackTimeLabel', () => {
  // 平均で探索空間の半分を試す前提: 秒数 = 2^(bits-1) / 毎秒試行回数
  const bitsForSeconds = (seconds: number) => 1 + Math.log2(CRACK_GUESSES_PER_SECOND * seconds);
  const yearSeconds = 365.25 * 24 * 60 * 60;

  it('試行速度の前提は毎秒100億回である', () => {
    expect(CRACK_GUESSES_PER_SECOND).toBe(10_000_000_000);
  });

  it('秒・分・時間・日・年で表示する', () => {
    expect(estimateCrackTimeLabel(bitsForSeconds(30))).toBe('約30秒');
    expect(estimateCrackTimeLabel(bitsForSeconds(30 * 60))).toBe('約30分');
    expect(estimateCrackTimeLabel(bitsForSeconds(12 * 3600))).toBe('約12時間');
    expect(estimateCrackTimeLabel(bitsForSeconds(100 * 86400))).toBe('約100日');
    expect(estimateCrackTimeLabel(bitsForSeconds(5 * yearSeconds))).toBe('約5年');
  });

  it('単位の境界で繰り上がる', () => {
    expect(estimateCrackTimeLabel(bitsForSeconds(59))).toBe('約59秒');
    expect(estimateCrackTimeLabel(bitsForSeconds(60))).toBe('約1分');
    expect(estimateCrackTimeLabel(bitsForSeconds(3600))).toBe('約1時間');
  });

  it('万年・億年・兆年で表示する', () => {
    expect(estimateCrackTimeLabel(bitsForSeconds(50_000 * yearSeconds))).toBe('約5万年');
    expect(estimateCrackTimeLabel(bitsForSeconds(300_000_000 * yearSeconds))).toBe('約3億年');
    expect(estimateCrackTimeLabel(bitsForSeconds(2_000_000_000_000 * yearSeconds))).toBe('約2兆年');
  });

  it('極端に大きい値でも指数表記で短く表示する', () => {
    // 最大設定（64文字・全文字種）のエントロピーは約412ビット
    expect(estimateCrackTimeLabel(412)).toMatch(/^約\d\.\d×10\^106年$/);
    expect(estimateCrackTimeLabel(10_000)).toMatch(/^約\d\.\d×10\^\d+年$/);
  });

  it('小さい値・境界値でも破綻しない', () => {
    expect(estimateCrackTimeLabel(10)).toBe('1秒未満');
    expect(estimateCrackTimeLabel(0)).toBe('1秒未満');
    expect(estimateCrackTimeLabel(-10)).toBe('1秒未満');
    expect(estimateCrackTimeLabel(Number.NaN)).toBe('推定不可');
    expect(estimateCrackTimeLabel(Number.POSITIVE_INFINITY)).toBe('推定不可');
  });
});

describe('記号セット', () => {
  it('少なめは10文字、標準は従来の記号プールである', () => {
    expect(SYMBOL_SETS.minimal).toBe('!@#$%^&*-_');
    expect(SYMBOL_SETS.standard).toBe('!@#$%^&*()-_=+[]{};:,.<>?');
  });

  it('少なめを選ぶと記号プールが少なめセットになる', () => {
    expect(selectedCharsets({ ...allOn, symbolSet: 'minimal' })).toContain(SYMBOL_SETS.minimal);
    expect(selectedCharsets(allOn)).toContain(SYMBOL_SETS.standard);
  });

  it('記号のみ・少なめでは少なめセットの文字だけを使う', () => {
    const password = generatePassword(
      {
        length: 32,
        lowercase: false,
        uppercase: false,
        digits: false,
        symbols: true,
        symbolSet: 'minimal',
        excludeAmbiguous: false,
        excludedChars: '',
      },
      seededRandom(42),
    );
    expect([...password].every((ch) => SYMBOL_SETS.minimal.includes(ch))).toBe(true);
  });

  it('少なめは標準よりエントロピー概算が小さい', () => {
    expect(estimateEntropyBits({ ...allOn, symbolSet: 'minimal' })).toBeLessThan(
      estimateEntropyBits(allOn),
    );
  });

  it('不正な記号セットは標準に正規化する', () => {
    const invalid = { ...allOn, symbolSet: 'unknown' } as unknown as PasswordOptions;
    expect(normalizeOptions(invalid).symbolSet).toBe('standard');
  });
});

describe('groupPassword', () => {
  it('4文字ごとに半角スペースで区切る', () => {
    expect(groupPassword('abcdefghijklmnop')).toBe('abcd efgh ijkl mnop');
  });

  it('4で割り切れない長さでは末尾に区切りを付けない', () => {
    expect(groupPassword('abcdefghi')).toBe('abcd efgh i');
    expect(groupPassword('abcd')).toBe('abcd');
    expect(groupPassword('')).toBe('');
  });

  it('区切りを除くと元のパスワードに戻る', () => {
    const password = 'Ab3!xY9zqwerty12';
    expect(groupPassword(password).replaceAll(' ', '')).toBe(password);
  });
});

describe('generatePasswords', () => {
  it('指定した件数だけ、設定どおりの長さで生成する', () => {
    const passwords = generatePasswords(allOn, 10, seededRandom(3));
    expect(passwords).toHaveLength(10);
    for (const password of passwords) expect(password).toHaveLength(16);
  });

  it('件数が0以下なら空配列を返す', () => {
    expect(generatePasswords(allOn, 0, seededRandom(3))).toEqual([]);
    expect(generatePasswords(allOn, -1, seededRandom(3))).toEqual([]);
  });
});

describe('countCharsets', () => {
  it('大文字・小文字・数字・記号の個数を数える', () => {
    expect(countCharsets('Abc123!@')).toEqual({
      uppercase: 1,
      lowercase: 2,
      digits: 3,
      symbols: 2,
    });
  });

  it('含まれない文字種は0になる', () => {
    expect(countCharsets('abcdefgh')).toEqual({
      uppercase: 0,
      lowercase: 8,
      digits: 0,
      symbols: 0,
    });
    expect(countCharsets('')).toEqual({ uppercase: 0, lowercase: 0, digits: 0, symbols: 0 });
  });

  it('記号セットの全文字を記号として数え、合計が長さと一致する', () => {
    const password = SYMBOL_SETS.standard + SYMBOL_SETS.minimal;
    const counts = countCharsets(password);
    expect(counts.symbols).toBe(password.length);
    expect(counts.uppercase + counts.lowercase + counts.digits + counts.symbols).toBe(
      password.length,
    );
  });

  it('生成結果の内訳の合計は長さと一致し、有効な各文字種は1文字以上ある', () => {
    const password = generatePassword({ ...allOn, length: 32 }, seededRandom(7));
    const counts = countCharsets(password);
    expect(counts.uppercase + counts.lowercase + counts.digits + counts.symbols).toBe(32);
    expect(counts.uppercase).toBeGreaterThanOrEqual(1);
    expect(counts.lowercase).toBeGreaterThanOrEqual(1);
    expect(counts.digits).toBeGreaterThanOrEqual(1);
    expect(counts.symbols).toBeGreaterThanOrEqual(1);
  });
});

describe('charsetRatioPercent', () => {
  it('文字種の割合を%で返す（大文字など）', () => {
    expect(charsetRatioPercent(4, 16)).toBe(25);
    expect(charsetRatioPercent(0, 16)).toBe(0);
    expect(charsetRatioPercent(0, 0)).toBe(0);
    expect(charsetRatioPercent(1, 7)).toBeCloseTo(100 / 7);
  });
});


describe('紛らわしい文字の除外', () => {
  it('除外ONでは各プールから 0 O 1 l I が除かれる', () => {
    const charsets = selectedCharsets({ ...allOn, excludeAmbiguous: true });
    for (const charset of charsets) {
      for (const ch of '0O1lI') expect(charset).not.toContain(ch);
    }
    expect(charsets).toContain('abcdefghijkmnopqrstuvwxyz');
    expect(charsets).toContain('ABCDEFGHJKLMNPQRSTUVWXYZ');
    expect(charsets).toContain('23456789');
  });

  it('除外ONでも生成結果に紛らわしい文字が含まれず、各文字種の保証は維持される', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const password = generatePassword(
        { ...allOn, length: 64, excludeAmbiguous: true },
        seededRandom(seed),
      );
      expect(password).not.toMatch(/[0O1lI]/);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/[2-9]/);
    }
  });

  it('除外ONではエントロピー概算が除外後のプールで計算される', () => {
    expect(estimateEntropyBits({ ...allOn, excludeAmbiguous: true })).toBeLessThan(
      estimateEntropyBits(allOn),
    );
  });

  it('全文字種無効＋除外ONでも小文字（lを除く）で生成する', () => {
    const password = generatePassword(
      {
        ...allOn,
        lowercase: false,
        uppercase: false,
        digits: false,
        symbols: false,
        excludeAmbiguous: true,
      },
      seededRandom(3),
    );
    expect(password).toMatch(/^[a-km-z]{16}$/);
  });
});

describe('除外文字のカスタム入力', () => {
  it('指定した文字が各プールから除かれる', () => {
    const charsets = selectedCharsets({ ...allOn, excludedChars: 'aA0!' });
    for (const charset of charsets) {
      for (const ch of 'aA0!') expect(charset).not.toContain(ch);
    }
  });

  it('生成結果に除外文字が含まれず、エントロピー概算も除外後で計算される', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const password = generatePassword(
        { ...allOn, length: 64, excludedChars: 'abcABC012' },
        seededRandom(seed),
      );
      expect(password).not.toMatch(/[abcABC012]/);
    }
    expect(estimateEntropyBits({ ...allOn, excludedChars: 'abcABC012' })).toBeLessThan(
      estimateEntropyBits(allOn),
    );
  });

  it('除外で空になった文字種はプールから外れる', () => {
    const charsets = selectedCharsets({ ...allOn, excludedChars: '0123456789' });
    expect(charsets).toHaveLength(3);
    expect(charsets.join('')).not.toMatch(/[0-9]/);
  });

  it('全プールが空になる場合は小文字にフォールバックして生成できる', () => {
    const password = generatePassword(
      {
        ...allOn,
        excludedChars:
          'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()-_=+[]{};:,.<>?',
      },
      seededRandom(3),
    );
    expect(password).toMatch(/^[a-z]{16}$/);
  });

  it('除外文字の重複は正規化で除かれる', () => {
    expect(normalizeOptions({ ...allOn, excludedChars: 'aabbaa' }).excludedChars).toBe('ab');
  });
});

describe('countSymbolKinds', () => {
  it('記号の種類数を重複を除いて数える', () => {
    expect(countSymbolKinds('Ab1!@!#@')).toBe(3);
    expect(countSymbolKinds('!!!!')).toBe(1);
  });
  it('記号がなければ0', () => {
    expect(countSymbolKinds('Abc123')).toBe(0);
    expect(countSymbolKinds('')).toBe(0);
  });
});

describe('countDuplicateCharacters', () => {
  it('重複がなければ重複文字数は0でユニークは全長と一致する', () => {
    expect(countDuplicateCharacters('Abc123!@')).toEqual({
      uniqueCharacters: 8,
      duplicateCharacters: 0,
    });
  });

  it('重複文字数は全長からユニーク文字数を引いた数（2回目以降の出現数）', () => {
    // a が3回・b が2回・c が1回: ユニーク3、全長6、重複3
    expect(countDuplicateCharacters('aaabbc')).toEqual({
      uniqueCharacters: 3,
      duplicateCharacters: 3,
    });
    expect(countDuplicateCharacters('aaaa')).toEqual({
      uniqueCharacters: 1,
      duplicateCharacters: 3,
    });
  });

  it('空文字列はどちらも0', () => {
    expect(countDuplicateCharacters('')).toEqual({
      uniqueCharacters: 0,
      duplicateCharacters: 0,
    });
  });
});
