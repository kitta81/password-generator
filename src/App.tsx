import {
  Button,
  Checkbox,
  Container,
  Group,
  MantineProvider,
  NumberInput,
  Radio,
  Slider,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useEffect, useState } from 'react';
import { PasswordDisplay } from './components/PasswordDisplay';
import {
  LENGTH_PRESETS,
  MAX_LENGTH,
  MIN_LENGTH,
  estimateEntropyBits,
  generatePassword,
} from './domain/logic';
import { loadSettings, saveSettings } from './domain/storage';
import type { PasswordOptions, SymbolSet } from './domain/types';

type CharsetKey = 'lowercase' | 'uppercase' | 'digits' | 'symbols';

const CHARSET_LABELS: { key: CharsetKey; label: string }[] = [
  { key: 'lowercase', label: '小文字 (a-z)' },
  { key: 'uppercase', label: '大文字 (A-Z)' },
  { key: 'digits', label: '数字 (0-9)' },
  { key: 'symbols', label: '記号 (!@#$…)' },
];

export default function App() {
  const [options, setOptions] = useState<PasswordOptions>(() => loadSettings());
  const [password, setPassword] = useState<string>(() => generatePassword(options));

  useEffect(() => {
    saveSettings(options);
  }, [options]);

  const applyOptions = (next: PasswordOptions) => {
    setOptions(next);
    setPassword(generatePassword(next));
  };

  const handleLengthChange = (value: number | string) => {
    const length = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(length)) return;
    applyOptions({ ...options, length });
  };

  const handleSymbolSetChange = (value: string) => {
    applyOptions({ ...options, symbolSet: value as SymbolSet });
  };

  const handleCharsetToggle = (key: CharsetKey, checked: boolean) => {
    const next = { ...options, [key]: checked };
    // 全ての文字種が無効になる変更は受け付けない
    if (!next.lowercase && !next.uppercase && !next.digits && !next.symbols) return;
    applyOptions(next);
  };

  return (
    <MantineProvider defaultColorScheme="auto">
      <Container size="sm" py="xl">
        <Stack gap="lg">
          <div>
            <Title order={1}>パスワード生成器</Title>
            <Text c="dimmed">
              長さと文字種を選んで、安全なランダムパスワードを生成します。生成はブラウザ内だけで行われ、パスワードは保存されません。
            </Text>
          </div>

          <PasswordDisplay password={password} entropyBits={estimateEntropyBits(options)} />

          <Button size="lg" onClick={() => setPassword(generatePassword(options))}>
            再生成する
          </Button>

          <Stack gap="xs">
            <Group justify="space-between" align="center">
              <Text fw={500}>長さ</Text>
              <NumberInput
                aria-label="パスワードの長さ"
                value={options.length}
                min={MIN_LENGTH}
                max={MAX_LENGTH}
                clampBehavior="strict"
                onChange={handleLengthChange}
                w={90}
              />
            </Group>
            <Group gap="xs" role="group" aria-label="長さプリセット">
              {LENGTH_PRESETS.map((preset) => (
                <Button
                  key={preset}
                  size="xs"
                  variant={options.length === preset ? 'filled' : 'default'}
                  aria-pressed={options.length === preset}
                  onClick={() => handleLengthChange(preset)}
                >
                  {preset}文字
                </Button>
              ))}
            </Group>
            <Slider
              aria-label="長さスライダー"
              value={options.length}
              min={MIN_LENGTH}
              max={MAX_LENGTH}
              onChange={handleLengthChange}
            />
          </Stack>

          <Stack gap="xs">
            <Text fw={500}>使う文字種</Text>
            <Group gap="md">
              {CHARSET_LABELS.map(({ key, label }) => (
                <Checkbox
                  key={key}
                  label={label}
                  checked={options[key]}
                  onChange={(event) => handleCharsetToggle(key, event.currentTarget.checked)}
                />
              ))}
            </Group>
            <Radio.Group
              label="記号セット"
              value={options.symbolSet}
              onChange={handleSymbolSetChange}
            >
              <Group gap="md" mt="xs">
                <Radio value="minimal" label="少なめ" disabled={!options.symbols} />
                <Radio value="standard" label="標準" disabled={!options.symbols} />
              </Group>
            </Radio.Group>
            <Text size="sm" c="dimmed">
              少なめは !@#$%^&amp;*-_ の10文字、標準は括弧などを含む26文字です。
            </Text>
            <Checkbox
              label="紛らわしい文字を除外する (0 O 1 l I)"
              checked={options.excludeAmbiguous}
              onChange={(event) =>
                applyOptions({ ...options, excludeAmbiguous: event.currentTarget.checked })
              }
            />
          </Stack>
        </Stack>
      </Container>
    </MantineProvider>
  );
}
