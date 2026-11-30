import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { ArrowIcon } from "@/components/ui/arrow-icon";
import { Button } from "@/components/ui/button";

export type TableActionLinkProps = Omit<
  ComponentProps<typeof Link>,
  "children" | "className"
> & {
  children: ReactNode;
  className?: string;
};

/** Table row navigation link styled consistently with the shared Button link variant. */
export function TableActionLink({
  children,
  className,
  ...linkProps
}: TableActionLinkProps) {
  return (
    <Button
      className={`group gap-[var(--space-2)] px-0 ${className ?? ""}`}
      render={<Link {...linkProps} />}
      size="sm"
      variant="link"
    >
      <span>{children}</span>
      <ArrowIcon
        className="transition-transform duration-[var(--motion-fast)] group-hover:translate-x-[calc(var(--space-1)/2)]"
        direction="right"
      />
    </Button>
  );
}
