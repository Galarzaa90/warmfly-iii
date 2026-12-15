import { Card, Container, Group, Skeleton, Stack } from "@mantine/core";

export default function ScopedDetailsReportSkeleton() {
  return (
    <Container size="xl" py="xl" aria-busy="true" aria-label="Loading report">
      <Stack gap="xl">
        <Stack gap={8}>
          <Skeleton height={30} width={220} />
          <Skeleton height={14} width={280} />
        </Stack>

        <Group align="end" gap="md">
          <Stack gap={6}>
            <Skeleton height={13} width={42} />
            <Skeleton height={36} width={260} radius="sm" />
          </Stack>
        </Group>

        <Group grow>
          {Array.from({ length: 2 }).map((_, index) => (
            <Card
              key={`total-${index}`}
              padding="lg"
              radius="md"
              style={{
                backgroundColor: "var(--app-panel)",
                border: "1px solid var(--app-border)",
              }}
            >
              <Skeleton height={13} width="42%" mb="md" />
              <Skeleton height={28} width="68%" />
            </Card>
          ))}
        </Group>

        <Card
          padding="lg"
          radius="md"
          style={{
            backgroundColor: "var(--app-panel-strong)",
            border: "1px solid var(--app-border)",
          }}
        >
          <Skeleton height={16} width={150} />
          <Skeleton height={13} width={220} mt={8} />
          <Skeleton height={250} radius="md" mt="md" />
        </Card>

        <Card
          padding="lg"
          radius="md"
          style={{
            backgroundColor: "var(--app-panel-strong)",
            border: "1px solid var(--app-border)",
          }}
        >
          <Group justify="space-between" mb="md">
            <Skeleton height={16} width={120} />
            <Skeleton height={20} width={88} radius="xl" />
          </Group>
          <Stack gap="sm">
            {Array.from({ length: 8 }).map((_, index) => (
              <Skeleton key={`transaction-${index}`} height={18} />
            ))}
          </Stack>
        </Card>
      </Stack>
    </Container>
  );
}
