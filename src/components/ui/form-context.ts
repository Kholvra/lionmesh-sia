"use client";

import { createContext } from "react";

export type FormContextValue = {
  errors: Record<string, string>;
  /** Clears a field's validation message after the control reports a new value. */
  clearError?: (key: string) => void;
};

export type FieldContextValue = {
  id: string;
  name: string;
  required: boolean;
  error?: string;
  errorId: string;
  helpText?: string;
  helpId: string;
};

export const FormContext = createContext<FormContextValue | undefined>(undefined);
export const FieldContext = createContext<FieldContextValue | undefined>(undefined);
