import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { PageHeader as BasePageHeader, type PageHeaderProps } from "@/components/ui/page-header";

export function PageHeader({ back, ...props }: PageHeaderProps) {
  return (
    <>
      {back ? (
        <div className="mb-[var(--space-4)]">
          <Link className={buttonVariants({ variant: "outline" })} href={back.href}>
            ← {back.label}
          </Link>
        </div>
      ) : null}
      <BasePageHeader {...props} breadcrumb={undefined} />
    </>
  );
}
