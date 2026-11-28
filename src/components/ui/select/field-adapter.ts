"use client";

/*
 * Provenance note: local compatibility adapter (no upstream source file).
 * Source family: https://github.com/untitleduico/react/tree/main/components/base/select
 * Docs: https://untitledui.com/react/components/select
 * License: MIT, Copyright (c) 2025 Untitled UI (https://github.com/untitleduico/react/blob/main/LICENSE)
 * Adopted: 2026-11-28
 *
 * Minimal FormField plumbing only: upstream React Aria components already expose
 * id / name / isRequired / isInvalid / aria-describedby; this hook supplies them
 * from our untouched FieldContext when a caller has not supplied them. It does
 * not alter upstream rendering, markup or behaviour.
 */

import { useContext } from "react";

import { FieldContext } from "@/components/ui/form-context";

type AriaFieldInput = {
  id?: string;
  name?: string;
  isRequired?: boolean;
  isInvalid?: boolean;
  "aria-describedby"?: string;
  validationBehavior?: "aria" | "native";
};

type NativeFieldInput = {
  id?: string;
  name?: string;
  required?: boolean;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
};

function joined(existing: string | undefined, extra: string | undefined): string | undefined {
  return [existing, extra].filter(Boolean).join(" ") || undefined;
}

/** Supplies React Aria Select-family fields from FormField's FieldContext. */
export function useSelectFieldProps<T extends AriaFieldInput>(props: T): T {
  const field = useContext(FieldContext);
  if (!field) return props;

  return {
    ...props,
    id: props.id ?? field.id,
    name: props.name ?? field.name,
    isRequired: props.isRequired ?? field.required,
    isInvalid: props.isInvalid ?? Boolean(field.error),
    "aria-describedby": joined(props["aria-describedby"], field.error ? field.errorId : field.helpText ? field.helpId : undefined),
    validationBehavior: props.validationBehavior ?? "native",
  };
}

/** Supplies native-select field attributes from FormField's FieldContext. */
export function useNativeSelectFieldProps<T extends NativeFieldInput>(props: T): T {
  const field = useContext(FieldContext);
  if (!field) return props;

  return {
    ...props,
    id: props.id ?? field.id,
    name: props.name ?? field.name,
    required: props.required ?? field.required,
    "aria-invalid": props["aria-invalid"] ?? Boolean(field.error),
    "aria-describedby": joined(props["aria-describedby"], field.error ? field.errorId : field.helpText ? field.helpId : undefined),
  };
}
