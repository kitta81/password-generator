import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { SETTINGS_KEY } from './domain/storage';

function displayedPassword(): string {
  return screen.getByLabelText('生成されたパスワード').textContent ?? '';
}

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('タイトルと既定の長さ16のパスワードを表示する', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'パスワード生成器' })).toBeInTheDocument();
    expect(displayedPassword()).toHaveLength(16);
  });

  it('強度の目安を表示する', () => {
    render(<App />);
    expect(screen.getByText(/強度の目安:/)).toBeInTheDocument();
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
    expect(JSON.parse(raw).version).toBe(2);
    expect(JSON.parse(raw).options.symbolSet).toBe('minimal');
    expect(raw).not.toContain(displayedPassword());
  });

  it('記号を無効にすると記号セットの選択も無効になる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByLabelText('記号 (!@#$…)'));
    expect(screen.getByLabelText('少なめ')).toBeDisabled();
    expect(screen.getByLabelText('標準')).toBeDisabled();
  });
});
