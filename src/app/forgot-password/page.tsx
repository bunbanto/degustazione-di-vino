import type { Metadata } from "next";
import ClientForgotPasswordPage from "./ClientForgotPasswordPage";

export const metadata: Metadata = {
  title: "Відновлення пароля",
  description: "Відновлення доступу до вашого акаунту Degustazione di Vino.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ForgotPasswordPage() {
  return <ClientForgotPasswordPage />;
}
