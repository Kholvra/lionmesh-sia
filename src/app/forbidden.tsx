import { ForbiddenState } from "@/components/ui/forbidden-state";

export default function Forbidden() {
  return (
    <main
      className="grid min-h-screen place-items-center bg-[var(--bg-app)] px-[var(--layout-page-gap)] py-[var(--space-8)]"
      id="konten"
    >
      <ForbiddenState variant="full" />
    </main>
  );
}
