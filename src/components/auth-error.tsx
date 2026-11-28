"use client";

import { useSearchParams } from "next/navigation";

import styles from "@/components/auth.module.css";

const MISSING_CODE_MESSAGE =
  "Tautan masuk tidak memiliki kode otorisasi. Buka kembali tautan dari email Anda atau minta tautan baru.";
const GENERIC_MESSAGE =
  "Autentikasi gagal. Silakan coba masuk lagi; jika berlanjut, hubungi administrator sistem.";

/** Known GoTrue messages are translated; the raw query value is never rendered. */
const SUPABASE_MESSAGES: readonly (readonly [RegExp, string])[] = [
  [/^invalid login credentials$/i, "Email atau kata sandi salah. Periksa kembali kredensial Anda."],
  [/^email not confirmed$/i, "Email Anda belum dikonfirmasi. Buka tautan konfirmasi yang dikirim ke email perusahaan Anda."],
  [/^user not found$/i, "Akun dengan email tersebut tidak ditemukan. Hubungi administrator sistem."],
  [/^(too many requests|for security purposes)/i, "Terlalu banyak percobaan masuk. Tunggu beberapa saat sebelum mencoba lagi."],
  [/expired/i, "Tautan masuk sudah kedaluwarsa. Minta tautan baru."],
  [/invalid (code|token)|token (is )?invalid/i, "Kode masuk tidak valid. Minta tautan baru untuk melanjutkan."],
  [/redirect[_ ]?url/i, "Alamat tujuan masuk tidak valid. Hubungi administrator sistem."],
  [/exchange|pkce|code verifier/i, "Penukaran kode otorisasi gagal. Minta tautan masuk baru."],
  [/oauth|provider/i, "Masuk dengan penyedia identitas gagal. Coba lagi atau hubungi administrator sistem."],
  [/signup|sign up/i, "Pendaftaran akun tidak tersedia. Hubungi administrator sistem."],
];

function errorMessage(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (normalized === "missing-auth-code") return MISSING_CODE_MESSAGE;
  for (const [pattern, message] of SUPABASE_MESSAGES) {
    if (pattern.test(normalized)) return message;
  }
  return GENERIC_MESSAGE;
}

export function AuthError() {
  const searchParams = useSearchParams();
  const error = searchParams.get("error");
  if (!error) return null;
  return (
    <p className={styles.error} role="alert">
      {errorMessage(error)}
    </p>
  );
}
