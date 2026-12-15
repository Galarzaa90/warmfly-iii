import { Container, Stack, Text, Title } from "@mantine/core";
import CategorySpendTimelineCard, {
  type CategorySpendMonth,
} from "./CategorySpendTimelineCard";
import ScopedTransactionsPanel from "./ScopedTransactionsPanel";
import { searchTransactions, type TransactionSplit } from "../lib/firefly";
import { groupTotalsByCurrency, yearEndDate, yearStartDate } from "../lib/reports";

const DAYS_30 = 30;
const DAYS_90 = 90;
const ALL_DATA_START = new Date(1970, 0, 1);
const PAGE_SIZE_OPTIONS = new Set([25, 50, 100]);
const SUMMARY_PAGE_SIZE = 100;

export type ScopedReportSearchParams = {
  preset?: "last-30-days" | "last-90-days" | "all-data" | "month" | "year";
  month?: string;
  year?: string;
  page?: string;
  limit?: string;
};

type Props = {
  name: string;
  scopeLabel: "Category" | "Tag";
  searchToken: "category_is" | "tag_is";
  basePath: string;
  searchParams?: ScopedReportSearchParams;
};

function formatDateOnly(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseMonth(value: string) {
  if (!/^\d{4}-\d{2}$/.test(value)) return null;
  const [year, month] = value.split("-").map(Number);
  return new Date(year, month - 1, 1);
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function endOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

function monthKey(date: Date) {
  return formatDateOnly(date).slice(0, 7);
}

function buildSpendTimeline(entries: TransactionSplit[], endDate: Date) {
  const selectedMonth = startOfMonth(endDate);
  const months: CategorySpendMonth[] = [];
  const totalsByCurrency = new Map<string, number>();

  for (let offset = 11; offset >= 0; offset -= 1) {
    const date = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() - offset, 1);
    months.push({
      key: monthKey(date),
      label: new Intl.DateTimeFormat("en-US", { month: "short" }).format(date),
      periodLabel: new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(date),
      amount: 0,
    });
  }

  const amounts = new Map<string, Map<string, number>>();
  entries.forEach((entry) => {
    if (entry.type !== "withdrawal") return;
    const amount = Math.abs(Number.parseFloat(entry.amount ?? "0"));
    if (Number.isNaN(amount) || amount <= 0) return;
    const currency = entry.currency_code ?? "Unknown";
    const byMonth = amounts.get(currency) ?? new Map<string, number>();
    const key = entry.date.toISOString().slice(0, 7);
    byMonth.set(key, (byMonth.get(key) ?? 0) + amount);
    amounts.set(currency, byMonth);
    totalsByCurrency.set(currency, (totalsByCurrency.get(currency) ?? 0) + amount);
  });

  const currencyCode = Array.from(totalsByCurrency.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
  const selectedAmounts = amounts.get(currencyCode ?? "") ?? new Map<string, number>();
  return {
    currencyCode,
    data: months.map((month) => ({ ...month, amount: selectedAmounts.get(month.key) ?? 0 })),
  };
}

function buildToken(key: string, value: string) {
  const escaped = value.trim().replace(/"/g, '\\"');
  return `${key}:${/\s/.test(escaped) ? `"${escaped}"` : escaped}`;
}

function toSplits(response: Awaited<ReturnType<typeof searchTransactions>>) {
  return response.data?.flatMap((item) => item.attributes.transactions ?? []) ?? [];
}

async function fetchAllMatchingSplits(query: string) {
  let page = 1;
  let totalPages = 1;
  const entries: TransactionSplit[] = [];
  while (page <= totalPages) {
    const response = await searchTransactions({ query, limit: SUMMARY_PAGE_SIZE, page });
    entries.push(...toSplits(response));
    totalPages = response.meta?.pagination?.total_pages ?? 1;
    page += 1;
  }
  return entries;
}

export default async function ScopedDetailsReport({
  name,
  scopeLabel,
  searchToken,
  basePath,
  searchParams,
}: Props) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const requestedYear = searchParams?.year ?? "";
  const yearNumber = /^\d{4}$/.test(requestedYear) ? Number(requestedYear) : currentYear;
  const year = yearNumber >= 1970 && yearNumber <= currentYear ? yearNumber : currentYear;
  const preset = ["last-30-days", "last-90-days", "all-data", "month", "year"].includes(
    searchParams?.preset ?? "",
  )
    ? searchParams!.preset!
    : "month";
  let startDate: Date;
  let rangeEndDate: Date;
  let dateRangeValue: string = preset;
  const parsedPage = Number.parseInt(searchParams?.page ?? "", 10);
  const parsedLimit = Number.parseInt(searchParams?.limit ?? "", 10);
  const page = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;
  const limit = Number.isNaN(parsedLimit) || !PAGE_SIZE_OPTIONS.has(parsedLimit) ? 50 : parsedLimit;

  if (preset === "year") {
    startDate = yearStartDate(year);
    rangeEndDate = yearEndDate(year);
    dateRangeValue = `year:${year}`;
  } else if (preset === "last-30-days") {
    startDate = new Date(now);
    startDate.setDate(now.getDate() - DAYS_30);
    rangeEndDate = now;
  } else if (preset === "last-90-days") {
    startDate = new Date(now);
    startDate.setDate(now.getDate() - DAYS_90);
    rangeEndDate = now;
  } else if (preset === "all-data") {
    startDate = new Date(ALL_DATA_START);
    rangeEndDate = now;
  } else {
    const selectedMonth = parseMonth(searchParams?.month ?? "") ?? startOfMonth(now);
    startDate = startOfMonth(selectedMonth);
    rangeEndDate = endOfMonth(selectedMonth);
    dateRangeValue = `month:${monthKey(startDate)}`;
  }

  let entries: TransactionSplit[] = [];
  let summaryEntries: TransactionSplit[] = [];
  let trendEntries: TransactionSplit[] = [];
  let totalPages = 1;
  let totalMatches: number | null = null;
  let errorMessage: string | null = null;
  try {
    const query = [
      `date_after:${formatDateOnly(startDate)}`,
      `date_before:${formatDateOnly(rangeEndDate)}`,
      buildToken(searchToken, name),
    ].join(" ");
    const trendStartDate = new Date(startOfMonth(rangeEndDate));
    trendStartDate.setMonth(trendStartDate.getMonth() - 11);
    const trendQuery = [
      `date_after:${formatDateOnly(trendStartDate)}`,
      `date_before:${formatDateOnly(endOfMonth(rangeEndDate))}`,
      buildToken(searchToken, name),
    ].join(" ");
    const fullEntriesRequest = fetchAllMatchingSplits(query);
    const [pageResponse, fullEntries, historicalEntries] = await Promise.all([
      searchTransactions({ query, limit, page }),
      fullEntriesRequest,
      preset === "year" ? fullEntriesRequest : fetchAllMatchingSplits(trendQuery),
    ]);
    entries = toSplits(pageResponse).sort((a, b) => b.date.getTime() - a.date.getTime());
    summaryEntries = fullEntries;
    trendEntries = historicalEntries;
    totalPages = pageResponse.meta?.pagination?.total_pages ?? 1;
    totalMatches = pageResponse.meta?.pagination?.total ?? 0;
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Unable to load transactions.";
  }

  const timelineEndDate = preset === "year" || preset === "month" ? rangeEndDate : now;
  const spendTimeline = buildSpendTimeline(trendEntries, timelineEndDate);

  return (
    <Container size="xl" py="xl">
      <Stack gap="xl">
        <div>
          <Title order={2}>{name}</Title>
          <Text c="dimmed" size="sm" mt={4}>
            {scopeLabel} spending and matching transactions.
          </Text>
        </div>
        <ScopedTransactionsPanel
          title="Transactions"
          dateRangeValue={dateRangeValue}
          latestYear={currentYear}
          year={preset === "year" ? year : undefined}
          entries={entries}
          incomeTotals={groupTotalsByCurrency(summaryEntries, "income")}
          expenseTotals={groupTotalsByCurrency(summaryEntries, "expense")}
          totalMatches={totalMatches}
          page={page}
          totalPages={totalPages}
          limit={limit}
          basePath={basePath}
          errorMessage={errorMessage}
        >
          <CategorySpendTimelineCard
            data={spendTimeline.data}
            currencyCode={spendTimeline.currencyCode}
            year={preset === "year" ? year : undefined}
          />
        </ScopedTransactionsPanel>
      </Stack>
    </Container>
  );
}
