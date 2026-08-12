import { notFound } from "next/navigation";
import ScopedDetailsReport, {
  type ScopedReportSearchParams,
} from "../../components/ScopedDetailsReport";
import { fetchCategories } from "../../lib/firefly";

export const dynamic = "force-dynamic";

export default async function CategoryDetailsPage({
  params,
  searchParams,
}: {
  params: { id: string } | Promise<{ id: string }>;
  searchParams?: ScopedReportSearchParams | Promise<ScopedReportSearchParams>;
}) {
  const { id } = await Promise.resolve(params);
  const resolvedSearchParams = await Promise.resolve(searchParams);
  const categories = (await fetchCategories()).data ?? [];
  const category = categories.find((item) => item.id === id);
  if (!category) notFound();

  return (
    <ScopedDetailsReport
      name={category.attributes.name}
      scopeLabel="Category"
      searchToken="category_is"
      basePath={`/categories/${category.id}`}
      searchParams={resolvedSearchParams}
    />
  );
}
