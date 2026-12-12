"use client";
import AuthLayout from "@/components/Auth/AuthLayout";
import RegisterForm from "@/components/Auth/RegisterForm";
import { useTranslations } from "next-intl";

export default function RegisterPage() {
  const t = useTranslations("auth");
  return (
    <AuthLayout title={t("Create a new account")} footerLink="login">
      <RegisterForm />
    </AuthLayout>
  );
}
