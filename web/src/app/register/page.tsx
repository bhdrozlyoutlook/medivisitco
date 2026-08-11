import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Firma Başvurusu" };

export default function RegisterPage() {
  return (
    <AuthShell title="Firma başvurusu" description="Bilgilerinizi iletin. Başvurunuzu inceleyip firma hesabınızı onayladıktan sonra sizi bilgilendireceğiz." footer={<>Zaten hesabınız var mı? <Link href="/login">Giriş yapın</Link></>}>
      <AuthForm mode="register" />
    </AuthShell>
  );
}
