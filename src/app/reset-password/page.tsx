import type { Metadata } from "next";
import ClientResetPasswordPage from "./ClientResetPasswordPage";

export const metadata: Metadata = {
  title: "Новий пароль",
  description: "Встановлення нового пароля для акаунту Degustazione di Vino.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ResetPasswordPage() {
  return <ClientResetPasswordPage />;
}
