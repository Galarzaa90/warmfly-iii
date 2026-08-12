import { Card, Container, SimpleGrid, Skeleton, Stack, Text, Title } from "@mantine/core";

type Props = {
  title: string;
  subtitle: string;
};

export default function ScopedListSkeleton({ title, subtitle }: Props) {
  return (
    <Container size="md" py="xl" aria-busy="true" aria-label="Loading list">
      <Stack gap="lg">
        <div>
          <Title order={2}>{title}</Title>
          <Text c="dimmed" size="sm" mt={4}>
            {subtitle}
          </Text>
        </div>

        <SimpleGrid cols={{ base: 2, sm: 3, md: 4, lg: 5 }} spacing="sm">
          {Array.from({ length: 20 }).map((_, index) => (
            <Card
              key={`scope-${index}`}
              padding="md"
              radius="md"
              style={{
                backgroundColor: "var(--app-panel-strong)",
                border: "1px solid var(--app-border)",
              }}
            >
              <Skeleton height={16} width={`${52 + ((index * 17) % 35)}%`} />
            </Card>
          ))}
        </SimpleGrid>
      </Stack>
    </Container>
  );
}
