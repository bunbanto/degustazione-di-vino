import ClientForgotPasswordPage from "@/app/forgot-password/ClientForgotPasswordPage";
import type { Metadata } from "next";
import { t, type Lang } from "@/i18n/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: Lang }>;
}): Promise<Metadata> {
  const { lang } = await params;
  return {
    title: t(lang, "forgotPassword.page.title"),
    description: t(lang, "forgotPassword.subtitle"),
    robots: { index: false, follow: false },
  };
}

export default async function ForgotPasswordPage({
  params,
}: {
  params: Promise<{ lang: Lang }>;
}) {
  await params;
  return <ClientForgotPasswordPage />;
}
