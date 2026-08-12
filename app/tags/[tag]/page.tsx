import { notFound } from "next/navigation";
import ScopedDetailsReport, {
  type ScopedReportSearchParams,
} from "../../components/ScopedDetailsReport";
import { fetchTags } from "../../lib/firefly";

export const dynamic = "force-dynamic";

export default async function TagDetailsPage({
  params,
  searchParams,
}: {
  params: { tag: string } | Promise<{ tag: string }>;
  searchParams?: ScopedReportSearchParams | Promise<ScopedReportSearchParams>;
}) {
  const { tag } = await Promise.resolve(params);
  const resolvedSearchParams = await Promise.resolve(searchParams);
  const name = decodeURIComponent(tag).trim();
  if (!name) notFound();
  const tags = (await fetchTags()).data ?? [];
  if (!tags.some((item) => item.attributes.tag === name)) notFound();

  return (
    <ScopedDetailsReport
      name={name}
      scopeLabel="Tag"
      searchToken="tag_is"
      basePath={`/tags/${encodeURIComponent(name)}`}
      searchParams={resolvedSearchParams}
    />
  );
}
