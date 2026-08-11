import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Giriş Yap" };

export default function LoginPage() {
  return (
    <AuthShell title="Tekrar hoş geldiniz" description="Medivisitco çalışma alanınıza giriş yapın." footer={<>Henüz hesabınız yok mu? <Link href="/register">Erken erişime katılın</Link></>}>
      <AuthForm mode="login" />
    </AuthShell>
  );
}
