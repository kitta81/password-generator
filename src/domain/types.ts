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
}
