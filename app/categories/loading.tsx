import ScopedListSkeleton from "../components/ScopedListSkeleton";

export default function LoadingCategories() {
  return (
    <ScopedListSkeleton
      title="Categories"
      subtitle="Pick a category to open its report."
    />
  );
}
