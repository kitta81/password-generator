/** 生成結果の文字種ごとの個数。パスワード自体は保存しない。 */
export interface CharsetCounts {
  /** 大文字（A-Z）の個数 */
  uppercase: number;
  /** 小文字（a-z）の個数 */
  lowercase: number;
  /** 数字（0-9）の個数 */
  digits: number;
  /** 記号の個数 */
  symbols: number;
}

/** 生成結果の重複の数え方。パスワード自体は保存しない。 */
export interface DuplicateCounts {
  /** ユニークな文字の種類数 */
  uniqueCharacters: number;
  /** 重複文字数（全長−ユニーク文字数。2回目以降の出現数） */
  duplicateCharacters: number;
}

/** 記号セット。minimal は少なめ、standard は標準。 */
export type SymbolSet = 'minimal' | 'standard';

/** パスワード生成の設定。生成したパスワード自体は保存しない。 */
export interface PasswordOptions {
  /** パスワードの長さ（8〜64） */
  length: number;
  /** 小文字（a-z）を使うか */
  lowercase: boolean;
  /** 大文字（A-Z）を使うか */
  uppercase: boolean;
  /** 数字（0-9）を使うか */
  digits: boolean;
  /** 記号を使うか */
  symbols: boolean;
  /** 記号を使う場合の記号セット */
  symbolSet: SymbolSet;
  /** 紛らわしい文字（0 O 1 l I）を生成対象から除外するか */
  excludeAmbiguous: boolean;
  /** 利用者が指定する除外文字（この文字列に含まれる文字を生成対象から除外する） */
  excludedChars: string;
}
