import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { SETTINGS_KEY } from './domain/storage';

function displayedPassword(): string {
  // 表示は4文字区切り（半角スペース入り）。元のパスワードは区切りを除いたもの
  return (screen.getByLabelText('生成されたパスワード').textContent ?? '').replaceAll(' ', '');
}

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('タイトルと既定の長さ16のパスワードを表示する', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'パスワード生成器' })).toBeInTheDocument();
    expect(displayedPassword()).toHaveLength(16);
    // 4文字ごとに区切って表示される（16文字 = 4文字×4グループ）
    expect(screen.getByLabelText('生成されたパスワード').textContent).toMatch(
      /^\S{4} \S{4} \S{4} \S{4}$/,
    );
  });

  it('強度の目安を表示する', () => {
    render(<App />);
    expect(screen.getByText(/強度の目安:/)).toBeInTheDocument();
  });

  it('生成結果の文字種内訳を表示し、合計が長さと一致する', () => {
    render(<App />);
    const password = displayedPassword();
    const breakdown = screen.getByText(/文字種の内訳:/).textContent ?? '';
    const match = breakdown.match(
      /大文字 (\d+)文字（全体の[\d.]+%） \/ 小文字 (\d+)文字（全体の[\d.]+%） \/ 数字 (\d+)文字（全体の[\d.]+%） \/ 記号 (\d+)文字（全体の[\d.]+%）/,
    );
    expect(match).not.toBeNull();
    const [, upper, lower, digits, symbols] = (match ?? []).map(Number);
    expect(upper).toBe([...password].filter((ch) => /[A-Z]/.test(ch)).length);
    expect(lower).toBe([...password].filter((ch) => /[a-z]/.test(ch)).length);
    expect(digits).toBe([...password].filter((ch) => /[0-9]/.test(ch)).length);
    expect(symbols).toBe([...password].filter((ch) => !/[A-Za-z0-9]/.test(ch)).length);
    expect(upper + lower + digits + symbols).toBe(password.length);
    // 記号・大文字・小文字の割合（小数第1位）も表示される
    const lowerRatio = ((lower / password.length) * 100).toFixed(1);
    expect(breakdown).toContain(`小文字 ${lower}文字（全体の${lowerRatio}%）`);
    const ratio = ((symbols / password.length) * 100).toFixed(1);
    expect(breakdown).toContain(`記号 ${symbols}文字（全体の${ratio}%）`);
    const upperRatio = ((upper / password.length) * 100).toFixed(1);
    expect(breakdown).toContain(`大文字 ${upper}文字（全体の${upperRatio}%）`);
    const digitsRatio = ((digits / password.length) * 100).toFixed(1);
    expect(breakdown).toContain(`数字 ${digits}文字（全体の${digitsRatio}%）`);
  });

  it('無効な文字種は内訳で0文字と表示される', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByLabelText('大文字 (A-Z)'));
    await user.click(screen.getByLabelText('数字 (0-9)'));
    await user.click(screen.getByLabelText('記号 (!@#$…)'));
    expect(screen.getByText(/文字種の内訳:/)).toHaveTextContent(
      '文字種の内訳: 大文字 0文字（全体の0.0%） / 小文字 16文字（全体の100.0%） / 数字 0文字（全体の0.0%） / 記号 0文字（全体の0.0%）',
    );
  });

  it('生成結果の重複文字数とユニーク文字数を表示する', () => {
    render(<App />);
    const password = displayedPassword();
    const unique = new Set([...password]).size;
    expect(
      screen.getByText(`重複文字数: ${password.length - unique}文字（ユニーク ${unique}文字）`),
    ).toBeInTheDocument();
  });

  it('生成結果の記号の種類数を表示する', () => {
    render(<App />);
    const password = displayedPassword();
    const kinds = new Set([...password].filter((ch) => !/[A-Za-z0-9]/.test(ch))).size;
    expect(screen.getByText(`記号の種類数: ${kinds}種類`)).toBeInTheDocument();
  });

  it('推定解読時間と推定前提を表示する', () => {
    render(<App />);
    expect(screen.getByText(/推定解読時間:/)).toBeInTheDocument();
    expect(screen.getByText(/毎秒100億回/)).toBeInTheDocument();
    expect(screen.getByText(/平均で探索空間の半分/)).toBeInTheDocument();
  });

  it('長さを変更するとその長さで再生成される', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('パスワードの長さ'), { target: { value: '24' } });
    expect(displayedPassword()).toHaveLength(24);
  });

  it('長さプリセット（12/16/24文字）で切り替えられる', async () => {
    const user = userEvent.setup();
    render(<App />);
    // 既定16文字のプリセットが選択状態
    expect(screen.getByRole('button', { name: '16文字' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '12文字' }));
    expect(displayedPassword()).toHaveLength(12);
    expect(screen.getByRole('button', { name: '12文字' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '16文字' })).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: '24文字' }));
    expect(displayedPassword()).toHaveLength(24);
    // プリセット外の長さではどれも選択状態にならない
    fireEvent.change(screen.getByLabelText('パスワードの長さ'), { target: { value: '20' } });
    for (const name of ['12文字', '16文字', '24文字']) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('文字種を小文字だけにすると小文字だけのパスワードになる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByLabelText('大文字 (A-Z)'));
    await user.click(screen.getByLabelText('数字 (0-9)'));
    await user.click(screen.getByLabelText('記号 (!@#$…)'));
    expect(displayedPassword()).toMatch(/^[a-z]+$/);
  });

  it('最後の1つの文字種は外せない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByLabelText('大文字 (A-Z)'));
    await user.click(screen.getByLabelText('数字 (0-9)'));
    await user.click(screen.getByLabelText('記号 (!@#$…)'));
    await user.click(screen.getByLabelText('小文字 (a-z)'));
    expect(screen.getByLabelText('小文字 (a-z)')).toBeChecked();
    expect(displayedPassword()).toMatch(/^[a-z]+$/);
  });

  it('再生成ボタンで有効なパスワードを生成し直す', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: '再生成する' }));
    expect(displayedPassword()).toHaveLength(16);
  });

  it('10件生成ボタンで現在の設定のまま10件を一覧表示し、設定変更で消える', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(
      screen.queryByRole('list', { name: '生成したパスワード一覧（10件）' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '10件生成する' }));
    const list = screen.getByRole('list', { name: '生成したパスワード一覧（10件）' });
    const items = list.querySelectorAll('li');
    expect(items).toHaveLength(10);
    for (const item of items) {
      expect((item.textContent ?? '').replaceAll(' ', '')).toHaveLength(16);
    }
    // 設定を変更すると古い設定の一覧は消える
    fireEvent.change(screen.getByLabelText('パスワードの長さ'), { target: { value: '24' } });
    expect(
      screen.queryByRole('list', { name: '生成したパスワード一覧（10件）' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '10件生成する' }));
    const items24 = screen
      .getByRole('list', { name: '生成したパスワード一覧（10件）' })
      .querySelectorAll('li');
    expect(items24).toHaveLength(10);
    for (const item of items24) {
      expect((item.textContent ?? '').replaceAll(' ', '')).toHaveLength(24);
    }
  });

  it('Rキーでパスワードを再生成する', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByText('キーボードのRキーでも再生成できます')).toBeInTheDocument();
    const before = displayedPassword();
    // 再生成で同じパスワードになる確率は無視できるほど小さいが、
    // 万一に備えて数回試し、変わることを確認する
    let changed = false;
    for (let i = 0; i < 5 && !changed; i++) {
      await user.keyboard('r');
      changed = displayedPassword() !== before;
    }
    expect(changed).toBe(true);
    expect(displayedPassword()).toHaveLength(16);
  });

  it('大文字のRキーでも再生成し、現在の設定を保つ', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: '12文字' }));
    const before = displayedPassword();
    let changed = false;
    for (let i = 0; i < 5 && !changed; i++) {
      await user.keyboard('R');
      changed = displayedPassword() !== before;
    }
    expect(changed).toBe(true);
    expect(displayedPassword()).toHaveLength(12);
  });

  it('入力欄フォーカス中・修飾キー併用時・長押し繰り返しではRキーで再生成しない', () => {
    render(<App />);
    const before = displayedPassword();
    const lengthInput = screen.getByLabelText('パスワードの長さ');
    lengthInput.focus();
    fireEvent.keyDown(lengthInput, { key: 'r' });
    fireEvent.keyDown(window, { key: 'r', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'r', metaKey: true });
    fireEvent.keyDown(window, { key: 'r', altKey: true });
    fireEvent.keyDown(window, { key: 'r', repeat: true });
    fireEvent.keyDown(window, { key: 'r', isComposing: true });
    fireEvent.keyDown(window, { key: 'x' });
    expect(displayedPassword()).toBe(before);
  });

  it('コピーボタンでクリップボードへコピーする', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<App />);
    const password = displayedPassword();
    await user.click(screen.getByRole('button', { name: 'コピー' }));
    expect(writeText).toHaveBeenCalledWith(password);
    expect(await screen.findByRole('button', { name: 'コピーしました' })).toBeInTheDocument();
  });

  it('設定は保存されるがパスワードはlocalStorageに残らない', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByLabelText('記号 (!@#$…)'));
    const password = displayedPassword();
    const raw = localStorage.getItem(SETTINGS_KEY) ?? '';
    expect(raw).not.toContain(password);
    expect(JSON.parse(raw).options.symbols).toBe(false);
  });

  it('保存済みの設定を復元する', () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        version: 1,
        options: { length: 20, lowercase: true, uppercase: false, digits: false, symbols: false },
      }),
    );
    render(<App />);
    expect(displayedPassword()).toMatch(/^[a-z]{20}$/);
    expect(screen.getByLabelText('大文字 (A-Z)')).not.toBeChecked();
  });

  it('記号セットを少なめにすると記号が少なめセットだけになり、設定が保存される', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByLabelText('標準')).toBeChecked();
    await user.click(screen.getByLabelText('少なめ'));
    expect(screen.getByLabelText('少なめ')).toBeChecked();
    const symbolsOnly = [...displayedPassword()].filter((ch) => !/[a-zA-Z0-9]/.test(ch));
    expect(symbolsOnly.length).toBeGreaterThan(0);
    expect(symbolsOnly.every((ch) => '!@#$%^&*-_'.includes(ch))).toBe(true);
    const raw = localStorage.getItem(SETTINGS_KEY) ?? '';
    expect(JSON.parse(raw).version).toBe(4);
    expect(JSON.parse(raw).options.symbolSet).toBe('minimal');
    expect(raw).not.toContain(displayedPassword());
  });

  it('紛らわしい文字を除外すると生成結果に 0 O 1 l I が含まれず、設定が保存される', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByLabelText('紛らわしい文字を除外する (0 O 1 l I)'));
    expect(screen.getByLabelText('紛らわしい文字を除外する (0 O 1 l I)')).toBeChecked();
    expect(displayedPassword()).not.toMatch(/[0O1lI]/);
    const raw = localStorage.getItem(SETTINGS_KEY) ?? '';
    expect(JSON.parse(raw).options.excludeAmbiguous).toBe(true);
  });

  it('除外する文字を入力すると生成結果に含まれず、設定が保存される', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('除外する文字'), 'abcABC012');
    expect(displayedPassword()).not.toMatch(/[abcABC012]/);
    const raw = localStorage.getItem(SETTINGS_KEY) ?? '';
    expect(JSON.parse(raw).options.excludedChars).toBe('abcABC012');
  });

  it('記号を無効にすると記号セットの選択も無効になる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByLabelText('記号 (!@#$…)'));
    expect(screen.getByLabelText('少なめ')).toBeDisabled();
    expect(screen.getByLabelText('標準')).toBeDisabled();
  });
});
