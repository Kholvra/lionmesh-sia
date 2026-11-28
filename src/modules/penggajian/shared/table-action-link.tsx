import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { Button } from "@/components/ui-adopt/button";
import { ArrowIcon } from "@/components/ui/arrow-icon";

export type TableActionLinkProps = Omit<
  ComponentProps<typeof Link>,
  "children" | "className"
> & {
  children: ReactNode;
  className?: string;
  direction?: "right" | "left";
  iconPosition?: "start" | "end";
  spacing?: "tight" | "default";
  underline?: boolean;
};

/** Action anchors keep routing via Link and use the adopted link-styled Button. */
export function TableActionLink({
  children,
  className,
  direction = "right",
  iconPosition = "end",
  spacing = "default",
  underline,
  ...linkProps
}: TableActionLinkProps) {
  void underline;
  const icon = (
    <ArrowIcon
      className={`transition-transform duration-[var(--motion-fast)] group-hover:translate-x-[calc(var(--space-1)/2)] ${
        direction === "left" ? "rotate-180 group-hover:-translate-x-[calc(var(--space-1)/2)]" : ""
      }`}
      direction={direction}
    />
  );

  return (
    <Button
      className={`group ${spacing === "tight" ? "" : "gap-[var(--space-2)]"} ${className ?? ""}`}
      render={<Link {...linkProps} />}
      size="sm"
      variant="link"
    >
      {iconPosition === "start" ? (
        <>
          {icon}
          <span>{children}</span>
        </>
      ) : (
        <>
          <span>{children}</span>
          {icon}
        </>
      )}
    </Button>
  );
}
