import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your personal money tracker.",
};

export default function LoginPage() {
  return <LoginForm />;
}
