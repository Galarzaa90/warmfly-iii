import { Container } from '@mantine/core';
import OverviewPanel, { type DailyBalance } from './components/OverviewPanel';
import {
  fetchBudgets,
  fetchAccounts,
  fetchTransactions,
  fetchInsightExpenseCategories,
  fetchInsightExpenseNoCategory,
  type AccountRead,
  type BudgetRead,
  type InsightGroupEntry,
  type InsightTotalEntry,
  type TransactionArray,
  type TransactionSplit,
} from './lib/firefly';
import { isCreditAccount } from './lib/reports';

export const dynamic = 'force-dynamic';

const RECENT_TRANSACTION_LIMIT = 10;
const WEEK_TRANSACTION_LIMIT = 100;
const CATEGORY_COLORS = [
  '#22c55e',
  '#ef4444',
  '#3b82f6',
  '#f59e0b',
  '#8b5cf6',
  '#eab308',
  '#14b8a6',
  '#ec4899',
  '#f97316',
  '#6366f1',
  '#84cc16',
  '#06b6d4',
];
function formatDateOnly(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function endOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

function parseDifferenceAmount(value?: string | null) {
  const amount = Math.abs(Number.parseFloat(value ?? '0'));
  return Number.isNaN(amount) ? 0 : amount;
}

function buildTransactionSplits(response: TransactionArray): TransactionSplit[] {
  return response.data?.flatMap((item) => item.attributes.transactions) ?? [];
}

async function fetchAllSplitsByType(
  type: 'income' | 'expense' | 'transfer',
  start: string,
  end: string,
) {
  const entries: TransactionSplit[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const response = await fetchTransactions({ type, start, end, page, limit: 100 });
    entries.push(...buildTransactionSplits(response));
    totalPages = response.meta?.pagination?.total_pages ?? 1;
    page += 1;
  }

  return entries;
}

type OverviewSummaryCard = {
  label: string;
  entries: { currency: string; amount: number }[];
  caption?: string;
  tone?: 'balance';
};

function summarizeByCurrency(entries: TransactionSplit[]) {
  const totals = new Map<string, number>();
  entries.forEach((entry) => {
    const amount = Math.abs(Number.parseFloat(entry.amount ?? '0'));
    if (Number.isNaN(amount)) return;
    const currency = entry.currency_code ?? 'Unknown';
    totals.set(currency, (totals.get(currency) ?? 0) + amount);
  });
  return Array.from(totals, ([currency, amount]) => ({ currency, amount })).sort(
    (a, b) => b.amount - a.amount,
  );
}

function buildBalanceByCurrency({
  income,
  cashExpenses,
  transfers,
}: {
  income: TransactionSplit[];
  cashExpenses: TransactionSplit[];
  transfers: TransactionSplit[];
}) {
  const totals = new Map<string, number>();
  const addEntries = (entries: TransactionSplit[], direction: 1 | -1) => {
    entries.forEach((entry) => {
      const amount = Math.abs(Number.parseFloat(entry.amount ?? '0'));
      if (Number.isNaN(amount)) return;
      const currency = entry.currency_code ?? 'Unknown';
      totals.set(currency, (totals.get(currency) ?? 0) + direction * amount);
    });
  };
  addEntries(income, 1);
  addEntries(cashExpenses, -1);
  addEntries(transfers, -1);
  return Array.from(totals, ([currency, amount]) => ({ currency, amount })).sort(
    (a, b) => Math.abs(b.amount) - Math.abs(a.amount),
  );
}

function buildDailyBalances(entries: TransactionSplit[], endDate: Date): DailyBalance[] {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(endDate);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    return date;
  });
  const balances = new Map(days.map((date) => [formatDateOnly(date), 0]));

  entries.forEach((entry) => {
    const key = formatDateOnly(entry.date);
    const amount = Math.abs(Number.parseFloat(entry.amount ?? '0'));
    if (!balances.has(key) || Number.isNaN(amount)) return;
    if (entry.type === 'deposit') {
      balances.set(key, (balances.get(key) ?? 0) + amount);
    } else if (entry.type === 'withdrawal') {
      balances.set(key, (balances.get(key) ?? 0) - amount);
    }
  });

  return days.map((date) => ({
    key: formatDateOnly(date),
    label: new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(date),
    dateLabel: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date),
    balance: balances.get(formatDateOnly(date)) ?? 0,
  }));
}

export default async function Home() {
  const endDate = new Date();
  const startDate = startOfMonth(endDate);
  const rangeEndDate = endOfMonth(endDate);
  const overviewMonth = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(endDate);
  const weekStart = new Date(endDate);
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - 6);

  let budgets: BudgetRead[] = [];
  let insightCategories: InsightGroupEntry[] = [];
  let insightNoCategory: InsightTotalEntry[] = [];
  let recentTransactions: TransactionSplit[] = [];
  let dailyBalances: DailyBalance[] = buildDailyBalances([], endDate);
  let summaryCards: OverviewSummaryCard[] = [];
  let errorMessage: string | null = null;

  try {
    const [
      recentTransactionsResponse,
      weekTransactionsResponse,
      accountsResponse,
      incomeEntries,
      expenseEntries,
      transferEntries,
      budgetsResponse,
      categoryResponse,
      noCategoryResponse,
    ] = await Promise.all([
      fetchTransactions({
        limit: RECENT_TRANSACTION_LIMIT,
      }),
      fetchTransactions({
        start: formatDateOnly(weekStart),
        end: formatDateOnly(endDate),
        limit: WEEK_TRANSACTION_LIMIT,
      }),
      fetchAccounts(),
      fetchAllSplitsByType('income', formatDateOnly(startDate), formatDateOnly(rangeEndDate)),
      fetchAllSplitsByType('expense', formatDateOnly(startDate), formatDateOnly(rangeEndDate)),
      fetchAllSplitsByType('transfer', formatDateOnly(startDate), formatDateOnly(rangeEndDate)),
      fetchBudgets({
        start: formatDateOnly(startDate),
        end: formatDateOnly(rangeEndDate),
      }),
      fetchInsightExpenseCategories({
        start: formatDateOnly(startDate),
        end: formatDateOnly(rangeEndDate),
      }),
      fetchInsightExpenseNoCategory({
        start: formatDateOnly(startDate),
        end: formatDateOnly(rangeEndDate),
      }),
    ]);

    recentTransactions = buildTransactionSplits(recentTransactionsResponse).sort(
      (a, b) => b.date.getTime() - a.date.getTime(),
    );
    dailyBalances = buildDailyBalances(buildTransactionSplits(weekTransactionsResponse), endDate);
    const creditAccountIds = new Set(
      (accountsResponse.data ?? [])
        .filter((account: AccountRead) => isCreditAccount(account))
        .map((account) => account.id),
    );
    const creditExpenses = expenseEntries.filter((entry) =>
      entry.source_id ? creditAccountIds.has(entry.source_id) : false,
    );
    const cashExpenses = expenseEntries.filter((entry) =>
      entry.source_id ? !creditAccountIds.has(entry.source_id) : true,
    );
    summaryCards = [
      { label: 'Total income', entries: summarizeByCurrency(incomeEntries) },
      { label: 'Total cash expenses', entries: summarizeByCurrency(cashExpenses) },
      { label: 'Total credit expenses', entries: summarizeByCurrency(creditExpenses) },
      { label: 'Total transfers', entries: summarizeByCurrency(transferEntries) },
      {
        label: 'Balance',
        entries: buildBalanceByCurrency({
          income: incomeEntries,
          cashExpenses,
          transfers: transferEntries,
        }),
        caption: 'Income - cash expenses - transfers',
        tone: 'balance',
      },
    ];
    budgets = budgetsResponse.data ?? [];
    insightCategories = categoryResponse;
    insightNoCategory = noCategoryResponse;
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : 'Unable to load expenses.';
  }

  const primaryCurrency =
    insightCategories[0]?.currency_code ?? summaryCards[0]?.entries[0]?.currency ?? null;

  const byCategory = new Map<string, number>();
  const categorySource = insightCategories.filter((entry) =>
    primaryCurrency ? entry.currency_code === primaryCurrency : true,
  );

  categorySource.forEach((entry) => {
    const name = entry.name ?? 'Uncategorized';
    const amount = parseDifferenceAmount(entry.difference);
    byCategory.set(name, (byCategory.get(name) ?? 0) + amount);
  });

  insightNoCategory
    .filter((entry) => (primaryCurrency ? entry.currency_code === primaryCurrency : true))
    .forEach((entry) => {
      const amount = parseDifferenceAmount(entry.difference);
      byCategory.set('Uncategorized', (byCategory.get('Uncategorized') ?? 0) + amount);
    });

  const categoryEntries = Array.from(byCategory.entries()).sort((a, b) => b[1] - a[1]);
  const topCategories = categoryEntries.slice(0, 10);
  const otherTotal = categoryEntries.slice(10).reduce((sum, [, value]) => sum + value, 0);
  const categorySlices = otherTotal
    ? [...topCategories, ['Other', otherTotal] as [string, number]]
    : topCategories;
  const budgetsWithLimits = budgets
    .map((budget) => {
      const spentEntry = budget.attributes.spent?.[0];
      const spentValue = parseDifferenceAmount(spentEntry?.sum ?? '0');
      const autoLimitValue = parseDifferenceAmount(budget.attributes.auto_budget_amount ?? '0');
      const resolvedLimit = autoLimitValue ?? 0;
      const currencyCode = spentEntry?.currency_code ?? budget.attributes.currency_code ?? null;
      const currencySymbol =
        spentEntry?.currency_symbol ?? budget.attributes.currency_symbol ?? null;
      return {
        id: budget.id,
        name: budget.attributes.name,
        spent: spentValue,
        currencyCode,
        currencySymbol,
        autoLimit: autoLimitValue,
        limit: resolvedLimit,
        limitCurrencyCode: currencyCode,
        limitCurrencySymbol: currencySymbol,
        usage: resolvedLimit ? spentValue / resolvedLimit : 0,
      };
    })
    .sort((a, b) => b.spent - a.spent);

  return (
    <Container size="xl" py="xl">
      <OverviewPanel
        recentTransactions={recentTransactions}
        dailyBalances={dailyBalances}
        summaryCards={summaryCards}
        overviewMonth={overviewMonth}
        primaryCurrency={primaryCurrency}
        categorySlices={categorySlices}
        categoryColors={CATEGORY_COLORS}
        budgetsWithLimits={budgetsWithLimits}
        errorMessage={errorMessage}
      />
    </Container>
  );
}
