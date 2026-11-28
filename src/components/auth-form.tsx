"use client";

import { useContext, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, Mail } from "lucide-react";

import { Form, FormField } from "@/components/ui";
import { FieldContext } from "@/components/ui/form-context";
import { Notice } from "@/components/ui-adopt/alert/notice";
import { Button } from "@/components/ui-adopt/button";
import { Input, InputBase } from "@/components/ui-adopt/input";
import { signInAction } from "@/lib/auth/server";

function VisibilityIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" viewBox="0 0 24 24">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" viewBox="0 0 24 24">
      <path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" />
      <path d="M9.9 5.2A10.5 10.5 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.1 3.9M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1.2 0 2.3-.3 3.3-.7" />
    </svg>
  );
}

const AUTH_ERROR_ID = "auth-form-error";

/** Keeps the field's own id/name/required/error wiring and the Indonesian toggle labels. */
function PasswordInput({
  hasError,
  onChange,
  value,
}: {
  hasError: boolean;
  onChange: (value: string) => void;
  value: string;
}) {
  const field = useContext(FieldContext);
  const [showPassword, setShowPassword] = useState(false);
  const describedBy = [
    hasError ? AUTH_ERROR_ID : undefined,
    field?.error ? field.errorId : field?.helpText ? field.helpId : undefined,
  ]
    .filter(Boolean)
    .join(" ") || undefined;

  return (
    <InputBase
      aria-describedby={describedBy}
      aria-invalid={hasError || Boolean(field?.error) ? true : undefined}
      autoComplete="current-password"
      icon={Lock}
      id={field?.id ?? "password"}
      name={field?.name ?? "password"}
      onChange={(event) => onChange(event.target.value)}
      required={field ? field.required : true}
      wrapperClassName="[&>button]:hidden"
      trailingAdornment={
        <button
          aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          aria-pressed={showPassword}
          className="inline-flex h-[var(--icon-target-size)] w-[var(--icon-target-size)] cursor-pointer items-center justify-center rounded-[var(--radius-md)] border-0 bg-transparent text-[color:var(--ink-400)] hover:text-[color:var(--text-primary)] focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[color:var(--border-focus)] focus-visible:outline-offset-[calc(var(--focus-ring-offset)*-1)]"
          onClick={() => setShowPassword((visible) => !visible)}
          type="button"
        >
          <VisibilityIcon visible={showPassword} />
        </button>
      }
      type={showPassword ? "text" : "password"}
      value={value}
    />
  );
}

export function AuthForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const result = await signInAction(email, password);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.push("/pengaturan");
      router.refresh();
    } catch {
      setError("Username atau password salah.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Form className="m-0" onSubmit={handleSubmit}>
      <FormField label="Email perusahaan" name="email" required>
        <Input
          aria-describedby={error ? AUTH_ERROR_ID : undefined}
          aria-invalid={error ? true : undefined}
          autoComplete="email"
          icon={Mail}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="nama@lionmesh.com"
          type="email"
          value={email}
        />
      </FormField>

      <FormField label="Kata sandi" name="password" required>
        <PasswordInput
          hasError={error !== null}
          onChange={setPassword}
          value={password}
        />
      </FormField>

      {error ? (
        <div id={AUTH_ERROR_ID}>
          <Notice tone="danger">{error}</Notice>
        </div>
      ) : null}
      <Button busy={isLoading} size="lg" type="submit">
        Masuk ke SIA
        <ArrowRight aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
      </Button>
    </Form>
  );
}
