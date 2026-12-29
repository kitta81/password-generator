import { Button, Group, Paper, Progress, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import {
  charsetRatioPercent,
  countCharsets,
  countDuplicateCharacters,
  countSymbolKinds,
  estimateCrackTimeLabel,
  groupPassword,
  strengthLabel,
} from '../domain/logic';

interface PasswordDisplayProps {
  password: string;
  entropyBits: number;
}

const STRENGTH_COLORS: Record<string, string> = {
  弱い: 'red',
  普通: 'yellow',
  強い: 'teal',
  非常に強い: 'green',
};

/** 生成結果の表示とコピー、強度の目安表示。 */
export function PasswordDisplay({ password, entropyBits }: PasswordDisplayProps) {
  // コピー済み表示は「そのパスワードをコピーしたとき」だけ出す（再生成で自動的に戻る）
  const [copiedPassword, setCopiedPassword] = useState<string | null>(null);
  const copied = copiedPassword === password;
  const label = strengthLabel(entropyBits);
  const counts = countCharsets(password);
  const duplicates = countDuplicateCharacters(password);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopiedPassword(password);
    } catch {
      setCopiedPassword(null);
    }
  };

  return (
    <Stack gap="sm">
      <Paper withBorder p="md" radius="md">
        <Text
          ff="monospace"
          size="lg"
          style={{ wordBreak: 'break-all' }}
          aria-label="生成されたパスワード"
        >
          {groupPassword(password)}
        </Text>
      </Paper>
      <Group justify="space-between" align="center">
        <Text size="sm" c="dimmed">
          強度の目安: {label}（約{Math.round(entropyBits)}ビット）
        </Text>
        <Button variant="light" onClick={handleCopy}>
          {copied ? 'コピーしました' : 'コピー'}
        </Button>
      </Group>
      <Text size="sm" c="dimmed">
        文字種の内訳: 大文字 {counts.uppercase}文字（全体の
        {charsetRatioPercent(counts.uppercase, password.length).toFixed(1)}%） / 小文字{' '}
        {counts.lowercase}文字（全体の
        {charsetRatioPercent(counts.lowercase, password.length).toFixed(1)}%） / 数字{' '}
        {counts.digits}文字（全体の
        {charsetRatioPercent(counts.digits, password.length).toFixed(1)}%） / 記号 {counts.symbols}
        文字（全体の
        {charsetRatioPercent(counts.symbols, password.length).toFixed(1)}%）
      </Text>
      <Text size="sm" c="dimmed">
        {`重複文字数: ${duplicates.duplicateCharacters}文字（ユニーク ${duplicates.uniqueCharacters}文字）`}
      </Text>
      <Text size="sm" c="dimmed">
        {`記号の種類数: ${countSymbolKinds(password)}種類`}
      </Text>
      <Progress value={Math.min(100, (entropyBits / 128) * 100)} color={STRENGTH_COLORS[label]} />
      <Text size="sm" c="dimmed">
        推定解読時間: {estimateCrackTimeLabel(entropyBits)}
        （平均で探索空間の半分を試す前提、毎秒100億回のオフライン総当たり想定の概算）
      </Text>
    </Stack>
  );
}
