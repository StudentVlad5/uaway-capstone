"use client";
import { useState } from "react";
import { useRouter } from "@/navigation";
import { Input } from "@/components/UI/Input/Input";
import { Button } from "@/components/UI/Button/Button";
import { BASE_URL } from "@/helper/CONST";
import { useTranslations } from "next-intl";

export default function RegisterForm() {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const t = useTranslations("auth");
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const res = await fetch(`${BASE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, phone }),
      });
      const data = await res.json();

      if (res.ok) {
        router.push("/login");
        router.refresh();
      } else {
        setError(data.message || t("Registration error"));
      }
    } catch (err) {
      setError(t("Invalid server"));
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="bg-red-50 border-l-4 border-red-400 p-4">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <Input
        id="email"
        label={t("mail")}
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        disabled={isLoading}
      />

      <Input
        id="phone"
        label={t("phone")}
        type="tel"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        disabled={isLoading}
      />

      <Input
        id="password"
        label={t("password")}
        type="password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        disabled={isLoading}
      />

      <div>
        <Button
          type="submit"
          isLoading={isLoading}
          disabled={isLoading || !email || !password || !phone}
        >
          {t("Register")}
        </Button>
      </div>
    </form>
  );
}
