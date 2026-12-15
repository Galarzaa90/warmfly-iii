"use client";

import { Card, Text } from "@mantine/core";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  LabelList,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type CategorySpendMonth = {
  key: string;
  label: string;
  periodLabel: string;
  amount: number;
};

type Props = {
  data: CategorySpendMonth[];
  currencyCode?: string | null;
  year?: number;
};

function formatMoney(amount: number, currencyCode?: string | null) {
  if (currencyCode && currencyCode !== "Unknown") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currencyCode,
      maximumFractionDigits: 2,
    }).format(amount);
  }
  return amount.toFixed(2);
}

function formatBarLabel(amount: number) {
  if (amount >= 1000) return `${Math.round(amount / 1000)}k`;
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount);
}

export default function CategorySpendTimelineCard({
  data,
  currencyCode,
  year,
}: Props) {
  const highest = Math.max(...data.map((item) => item.amount), 0);

  return (
    <Card
      padding="lg"
      radius="md"
      style={{
        backgroundColor: "var(--app-panel-strong)",
        border: "1px solid var(--app-border)",
      }}
    >
      <Text fw={600}>Monthly spending</Text>
      <Text size="sm" c="dimmed" mt={2}>
        {year ?? "Last 12 months"} · expenses only
        {currencyCode && currencyCode !== "Unknown" ? ` · ${currencyCode}` : null}
      </Text>

      <div style={{ width: "100%", height: 250, marginTop: 12 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 28, right: 4, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="label"
              stroke="#94a3b8"
              tickLine={false}
              axisLine={false}
              minTickGap={16}
            />
            <YAxis hide domain={[0, highest || 1]} />
            <Tooltip
              formatter={(value) => formatMoney(Number(value), currencyCode)}
              labelFormatter={(_, payload) =>
                (payload?.[0]?.payload as CategorySpendMonth | undefined)?.periodLabel ?? ""
              }
              contentStyle={{
                backgroundColor: "var(--app-panel)",
                border: "1px solid var(--app-border)",
                borderRadius: "12px",
              }}
              itemStyle={{ color: "var(--mantine-color-text)" }}
              labelStyle={{ color: "var(--mantine-color-text)" }}
              cursor={{ fill: "rgba(45, 212, 191, 0.08)" }}
            />
            <Bar dataKey="amount" name="Spent" fill="#2dd4bf" radius={[5, 5, 0, 0]}>
              <LabelList
                dataKey="amount"
                position="top"
                formatter={(value) => formatBarLabel(Number(value ?? 0))}
                fill="#cbd5e1"
                fontSize={12}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
