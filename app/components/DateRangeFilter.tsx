"use client";

import { Group, Loader, Select } from "@mantine/core";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";

type Props = {
  value: string;
  latestYear?: number;
  basePath?: string;
  isLoading?: boolean;
  onNavigate?: (url: string) => void;
};

export function dateRangeUrl(basePath: string, params: URLSearchParams, value: string) {
  const updated = new URLSearchParams(params);
  const [preset, period] = value.split(":");
  updated.set("preset", preset);
  updated.delete("month");
  updated.delete("year");
  if (period && (preset === "month" || preset === "year")) {
    updated.set(preset, period);
  }
  updated.delete("page");
  updated.delete("start");
  updated.delete("end");
  return `${basePath}?${updated.toString()}`;
}

export default function DateRangeFilter({
  value,
  latestYear,
  basePath = "/",
  isLoading = false,
  onNavigate,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const params = useMemo(
    () => new URLSearchParams(searchParams?.toString()),
    [searchParams],
  );

  const options = useMemo(() => {
    const now = new Date();
    const monthItems: { value: string; label: string }[] = [];

    for (let i = 0; i < 12; i += 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const label = new Intl.DateTimeFormat("en-US", {
        month: "long",
        year: "numeric",
      }).format(date);
      monthItems.push({ value: `month:${month}`, label });
    }

    const yearItems =
      latestYear === undefined
        ? []
        : Array.from({ length: latestYear - 1970 + 1 }, (_, index) => {
            const year = latestYear - index;
            return { value: `year:${year}`, label: String(year) };
          });

    return [
      {
        group: "Presets",
        items: [
          { value: "last-30-days", label: "Last 30 days" },
          { value: "last-90-days", label: "Last 90 days" },
          { value: "all-data", label: "All data" },
        ],
      },
      ...(yearItems.length ? [{ group: "Years", items: yearItems.slice(0, 3) }] : []),
      {
        group: "Months",
        items: monthItems,
      },
      ...(yearItems.length > 3 ? [{ group: "Earlier years", items: yearItems.slice(3) }] : []),
    ];
  }, [latestYear]);

  const navigate = (url: string) => {
    if (onNavigate) {
      onNavigate(url);
      return;
    }
    router.push(url);
  };

  return (
    <Group gap="md" wrap="wrap">
      <Select
        label="Range"
        value={value}
        data={options}
        searchable={latestYear !== undefined}
        disabled={isLoading}
        rightSection={isLoading ? <Loader size="xs" /> : null}
        rightSectionPointerEvents="none"
        onChange={(nextValue) => {
          if (nextValue && nextValue !== value) {
            navigate(dateRangeUrl(basePath, params, nextValue));
          }
        }}
        maxDropdownHeight={320}
        w={260}
      />
    </Group>
  );
}
