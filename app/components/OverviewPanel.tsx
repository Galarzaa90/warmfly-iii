'use client';

import {
  Badge,
  Card,
  Grid,
  GridCol,
  Group,
  Paper,
  Progress,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import TransactionsTable from './TransactionsTable';
import type { TransactionSplit } from '../lib/firefly';

type BudgetWithLimit = {
  id: string;
  name: string;
  spent: number;
  currencyCode?: string | null;
  currencySymbol?: string | null;
  autoLimit: number;
  limit: number;
  limitCurrencyCode?: string | null;
  limitCurrencySymbol?: string | null;
  usage: number;
};

type Props = {
  recentTransactions: TransactionSplit[];
  dailyBalances: DailyBalance[];
  summaryCards: SummaryCard[];
  overviewMonth: string;
  primaryCurrency?: string | null;
  categorySlices: [string, number][];
  categoryColors: string[];
  budgetsWithLimits: BudgetWithLimit[];
  errorMessage?: string | null;
};

type SummaryCard = {
  label: string;
  entries: { currency: string; amount: number }[];
  caption?: string;
  tone?: 'balance';
};

export type DailyBalance = {
  key: string;
  label: string;
  dateLabel: string;
  balance: number;
};

function formatAmount(
  amount: number,
  currencyCode?: string | null,
  currencySymbol?: string | null,
) {
  if (currencyCode) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currencyCode,
      maximumFractionDigits: 2,
    }).format(amount);
  }
  if (currencySymbol) {
    return `${currencySymbol}${amount.toFixed(2)}`;
  }
  return amount.toFixed(2);
}

export default function OverviewPanel({
  recentTransactions,
  dailyBalances,
  summaryCards,
  overviewMonth,
  primaryCurrency,
  categorySlices,
  categoryColors,
  budgetsWithLimits,
  errorMessage,
}: Props) {
  const isLoading = false;
  const weekBalance = dailyBalances.reduce((total, day) => total + day.balance, 0);

  const categoryChartData = useMemo(
    () =>
      categorySlices.map(([name, value], index) => ({
        name,
        value,
        color: categoryColors[index % categoryColors.length],
      })),
    [categoryColors, categorySlices],
  );
  const categoryTotal = useMemo(
    () => categoryChartData.reduce((sum, entry) => sum + entry.value, 0),
    [categoryChartData],
  );

  return (
    <Stack gap="xl">
      {errorMessage && !isLoading ? (
        <Paper
          radius="md"
          p="lg"
          style={{
            backgroundColor: 'var(--app-panel-strong)',
            border: '1px solid #3a1b1b',
          }}
        >
          <Text fw={600} mb={4}>
            Unable to load expenses
          </Text>
          <Text size="sm" c="dimmed">
            {errorMessage}
          </Text>
        </Paper>
      ) : null}

      <Title order={2}>{overviewMonth}</Title>

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 5 }}>
        {summaryCards.map((card) => (
          <Card
            key={card.label}
            padding="lg"
            radius="md"
            style={{
              backgroundColor: 'var(--app-panel)',
              border: '1px solid var(--app-border)',
            }}
          >
            <Text size="sm" c="dimmed">
              {card.label}
            </Text>
            {card.entries.length <= 1 ? (
              <Text
                fw={600}
                size="xl"
                c={
                  card.tone === 'balance'
                    ? card.entries[0]?.amount && card.entries[0].amount < 0
                      ? 'red.4'
                      : card.entries[0]?.amount && card.entries[0].amount > 0
                        ? 'green.4'
                        : undefined
                    : undefined
                }
              >
                {formatAmount(
                  card.entries[0]?.amount ?? 0,
                  card.entries[0]?.currency ?? primaryCurrency,
                )}
              </Text>
            ) : (
              <Stack gap={4} mt="xs">
                {card.entries.map((entry) => (
                  <Group key={entry.currency} justify="space-between">
                    <Text size="sm" c="dimmed">
                      {entry.currency}
                    </Text>
                    <Text
                      size="sm"
                      fw={600}
                      c={
                        card.tone === 'balance'
                          ? entry.amount < 0
                            ? 'red.4'
                            : entry.amount > 0
                              ? 'green.4'
                              : undefined
                          : undefined
                      }
                    >
                      {formatAmount(entry.amount, entry.currency)}
                    </Text>
                  </Group>
                ))}
              </Stack>
            )}
            {card.caption ? (
              <Text size="xs" c="dimmed" mt={6}>
                {card.caption}
              </Text>
            ) : null}
          </Card>
        ))}
      </SimpleGrid>

      <Grid gutter="xl">
        <GridCol span={{ base: 12, lg: 8 }}>
          <Stack gap="xl">
            <Card
              padding="lg"
              radius="md"
              style={{
                backgroundColor: 'var(--app-panel-strong)',
                border: '1px solid var(--app-border)',
              }}
            >
              <Group justify="space-between" align="flex-start" mb="md" wrap="wrap">
                <div>
                  <Text fw={600}>Your last 7 days</Text>
                </div>
                <Text
                  fw={700}
                  ff="monospace"
                  c={weekBalance > 0 ? 'green.4' : weekBalance < 0 ? 'red.4' : 'dimmed'}
                >
                  {weekBalance > 0 ? '+' : ''}
                  {formatAmount(weekBalance, primaryCurrency)}
                </Text>
              </Group>
              <div style={{ width: '100%', height: 140 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyBalances} margin={{ top: 12, right: 8, left: 8, bottom: 0 }}>
                    <XAxis dataKey="label" stroke="#94a3b8" tickLine={false} axisLine={false} />
                    <YAxis hide domain={[0, 'dataMax']} />
                    <ReferenceLine y={0} stroke="#64748b" strokeOpacity={0.65} />
                    <Tooltip
                      cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                      formatter={(_, __, item) => {
                        const balance = Number(item.payload?.balance ?? 0);
                        return `${balance > 0 ? '+' : ''}${formatAmount(balance, primaryCurrency)}`;
                      }}
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.dateLabel ?? ''}
                      contentStyle={{
                        backgroundColor: 'var(--app-panel)',
                        border: '1px solid var(--app-border)',
                        borderRadius: '10px',
                      }}
                      itemStyle={{ color: 'var(--mantine-color-text)' }}
                      labelStyle={{ color: 'var(--mantine-color-text)' }}
                    />
                    <Bar
                      dataKey={(day: DailyBalance) => Math.abs(day.balance)}
                      radius={[5, 5, 0, 0]}
                      maxBarSize={44}
                    >
                      {dailyBalances.map((day) => (
                        <Cell key={day.key} fill={day.balance >= 0 ? '#22c55e' : '#ef4444'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card
              padding="lg"
              radius="md"
              style={{
                backgroundColor: 'var(--app-panel-strong)',
                border: '1px solid var(--app-border)',
              }}
            >
              <Group justify="space-between" mb="md">
                <Text fw={600}>Recent transactions</Text>
                {isLoading ? (
                  <Skeleton height={18} width={90} radius="xl" />
                ) : (
                  <Badge variant="light" color="gray">
                    {recentTransactions.length}/10
                  </Badge>
                )}
              </Group>
              <TransactionsTable entries={recentTransactions} maxRows={10} isLoading={isLoading} />
            </Card>
          </Stack>
        </GridCol>

        <GridCol span={{ base: 12, lg: 4 }}>
          <Stack gap="xl">
            <Card
              padding="lg"
              radius="md"
              style={{
                backgroundColor: 'var(--app-panel)',
                border: '1px solid var(--app-border)',
              }}
            >
              <Text fw={600} mb="md">
                Categories breakdown
              </Text>
              {isLoading ? (
                <Stack gap="md">
                  <Skeleton height={220} width={220} radius="50%" style={{ margin: '0 auto' }} />
                  <Stack gap={8}>
                    {Array.from({ length: 3 }).map((_, index) => (
                      <Group key={`cat-skel-${index}`} justify="space-between">
                        <Skeleton height={10} width={120} />
                        <Skeleton height={10} width={80} />
                      </Group>
                    ))}
                  </Stack>
                </Stack>
              ) : categorySlices.length === 0 ? (
                <Text size="sm" c="dimmed">
                  No category data available yet.
                </Text>
              ) : (
                <Stack gap="md">
                  <div style={{ width: '100%', height: 280 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart margin={{ top: 12, right: 12, bottom: 12, left: 12 }}>
                        <Pie
                          data={categoryChartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius="88%"
                        >
                          {categoryChartData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => {
                            const numericValue = Array.isArray(value)
                              ? Number(value[0] ?? 0)
                              : Number(value ?? 0);

                            return formatAmount(
                              Number.isFinite(numericValue) ? numericValue : 0,
                              primaryCurrency,
                            );
                          }}
                          contentStyle={{
                            backgroundColor: 'var(--app-panel-strong)',
                            border: '1px solid var(--app-border)',
                            borderRadius: '12px',
                          }}
                          itemStyle={{ color: 'var(--mantine-color-text)' }}
                          labelStyle={{ color: 'var(--mantine-color-text)' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <Stack gap={8}>
                    {categoryChartData.map((entry) => (
                      <Group
                        key={entry.name}
                        justify="space-between"
                        align="center"
                        gap="sm"
                        wrap="nowrap"
                      >
                        <Group gap="xs" wrap="nowrap">
                          <span
                            style={{
                              width: 10,
                              height: 10,
                              minWidth: 10,
                              borderRadius: '50%',
                              backgroundColor: entry.color,
                              display: 'inline-block',
                            }}
                          />
                          <Text size="sm">
                            {entry.name} (
                            {categoryTotal > 0
                              ? `${Math.round((entry.value / categoryTotal) * 100)}%`
                              : '0%'}
                            )
                          </Text>
                        </Group>
                        <Text size="sm" ta="right">
                          {formatAmount(entry.value, primaryCurrency)}
                        </Text>
                      </Group>
                    ))}
                  </Stack>
                </Stack>
              )}
            </Card>

            <Card
              padding="lg"
              radius="md"
              style={{
                backgroundColor: 'var(--app-panel)',
                border: '1px solid var(--app-border)',
              }}
            >
              <Text fw={600} mb="md">
                Budgets
              </Text>
              {isLoading ? (
                <Stack gap="md">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <Stack key={`budget-skel-${index}`} gap={6}>
                      <Skeleton height={10} width="55%" />
                      <Skeleton height={10} width="75%" />
                      <Skeleton height={8} width="100%" />
                    </Stack>
                  ))}
                </Stack>
              ) : (
                <Stack gap="md">
                  {budgetsWithLimits.length === 0 ? (
                    <Text size="sm" c="dimmed">
                      No budget data available yet.
                    </Text>
                  ) : null}
                  {budgetsWithLimits.map((budget) => {
                    const percent =
                      budget.limit > 0 ? Math.min(100, (budget.spent / budget.limit) * 100) : 0;
                    const overBy = budget.limit > 0 ? budget.spent - budget.limit : 0;
                    const isOver = overBy > 0;

                    return (
                      <div key={budget.id}>
                        <Group justify="space-between" mb={6}>
                          <Text size="sm">{budget.name}</Text>
                          <Text size="sm" fw={600}>
                            {budget.limit > 0
                              ? `${formatAmount(
                                  budget.spent,
                                  budget.currencyCode,
                                  budget.currencySymbol,
                                )} of ${formatAmount(
                                  budget.limit,
                                  budget.limitCurrencyCode ?? budget.currencyCode,
                                  budget.limitCurrencySymbol ?? budget.currencySymbol,
                                )}`
                              : `Spent ${formatAmount(
                                  budget.spent,
                                  budget.currencyCode,
                                  budget.currencySymbol,
                                )}`}
                          </Text>
                        </Group>
                        {budget.limit > 0 ? (
                          <>
                            <Progress radius="xl" value={percent} color={isOver ? 'red' : 'cyan'} />
                            <Text size="xs" c={isOver ? 'red' : 'dimmed'} mt={6}>
                              {isOver
                                ? `Over by ${formatAmount(
                                    overBy,
                                    budget.limitCurrencyCode ?? budget.currencyCode,
                                    budget.limitCurrencySymbol ?? budget.currencySymbol,
                                  )}`
                                : 'Within budget'}
                            </Text>
                          </>
                        ) : (
                          <Text size="xs" c="dimmed">
                            No limit set.
                          </Text>
                        )}
                      </div>
                    );
                  })}
                </Stack>
              )}
            </Card>
          </Stack>
        </GridCol>
      </Grid>
    </Stack>
  );
}
