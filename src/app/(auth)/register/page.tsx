import type { Metadata } from "next";
import { RegisterForm } from "@/features/auth/components/register-form";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create your personal money tracker account.",
};

export default function RegisterPage() {
  return <RegisterForm />;
}
