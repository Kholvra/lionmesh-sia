/** Staging barrel for the adopted coss button family (ui/index.ts stays untouched). */
export { Button, type ButtonProps } from "./button";
// Server-safe: lives outside the "use client" button module.
export {
  buttonVariants,
  type ButtonSize,
  type ButtonVariant,
  type ButtonVariantsOptions,
} from "./button-variants";
export { Spinner } from "./spinner";
