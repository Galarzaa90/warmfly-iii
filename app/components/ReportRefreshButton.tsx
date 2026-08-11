'use client';

import { ActionIcon, Group, Text, Tooltip } from '@mantine/core';
import { IconRefresh } from '@tabler/icons-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';

export default function ReportRefreshButton({ fetchedAt }: { fetchedAt: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isRefreshing, startTransition] = useTransition();
  const fetchedLabel = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(fetchedAt));

  const refreshReport = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('refresh', String(Date.now()));
    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`);
    });
  };

  return (
    <Group gap="xs" wrap="nowrap">
      <Text size="sm" c="dimmed">
        Fetched {fetchedLabel}
      </Text>
      <Tooltip label="Refresh report" withArrow>
        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label="Refresh report"
          onClick={refreshReport}
          loading={isRefreshing}
        >
          <IconRefresh size={17} aria-hidden="true" />
        </ActionIcon>
      </Tooltip>
    </Group>
  );
}
