"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

import { buttonVariants } from "@/components/ui/button";
import type { ButtonVariant } from "@/components/ui/button";

/**
 * Link styled as a button. It is a client component on purpose: buttonVariants
 * lives in a "use client" module, and a server component cannot call it.
 */
export function TautanTombol({ variant = "outline", ...props }: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return <Link className={buttonVariants({ variant })} {...props} />;
}
