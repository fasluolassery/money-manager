import { ErrorState } from "@/components/ErrorState.js";
import { usePageTitle } from "@/lib/use-page-title.js";

export default function NotFoundPage() {
  usePageTitle("Not found");
  return (
    <main>
      <ErrorState message="This page doesn't exist." back={{ to: "/", label: "Go to Home" }} />
    </main>
  );
}
