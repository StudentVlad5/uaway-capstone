"use client";
import AuthLayout from "@/components/Auth/AuthLayout";
import LoginForm from "@/components/Auth/LoginForm";
import { useTranslations } from "next-intl";

export default function LoginPage() {
  const t = useTranslations("auth");
  return (
    <AuthLayout title={t("Log in to your account")} footerLink="register">
      <LoginForm />
    </AuthLayout>
  );
}
