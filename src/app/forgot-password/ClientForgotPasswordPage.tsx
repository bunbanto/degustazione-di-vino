"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { authAPI, getApiErrorMessage } from "@/services/api";
import { t } from "@/i18n/i18n";
import { getLangFromPath, withLang } from "@/i18n/routeUtils";

export default function ClientForgotPasswordPage() {
  const pathname = usePathname();
  const lang = getLangFromPath(pathname);

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setError("");
    setSubmitted(false);
    setLoading(true);

    try {
      await authAPI.forgotPassword(email, lang);
      setSubmitted(true);
    } catch (err) {
      setError(getApiErrorMessage(err, t(lang, "status.genericError")));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-rose-300/20 rounded-full blur-3xl animate-float" />
        <div
          className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-amber-300/20 rounded-full blur-3xl animate-float"
          style={{ animationDelay: "-3s" }}
        />
      </div>

      <div className="max-w-md w-full relative z-10">
        <div className="text-center mb-6 sm:mb-8">
          <Link
            href={withLang("/", lang)}
            className="text-2xl sm:text-4xl font-serif font-bold text-rose-800 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 transition-colors inline-block liquid-glass px-4 sm:px-6 py-2.5 sm:py-3 rounded-2xl"
          >
            🍷 Degustazione
          </Link>
          <p className="text-rose-600 dark:text-rose-400 mt-3 liquid-glass inline-block px-4 py-1.5 rounded-full text-sm">
            {t(lang, "forgotPassword.subtitle")}
          </p>
        </div>

        <div className="liquid-glass-heavy fluid-rounded-2xl sm:fluid-rounded-3xl p-5 sm:p-8 shadow-2xl">
          <h1 className="text-xl sm:text-2xl font-serif font-bold text-rose-900 dark:text-rose-200 mb-2 text-center">
            {t(lang, "forgotPassword.page.title")}
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-300 text-center mb-6">
            {t(lang, "forgotPassword.description")}
          </p>

          {error && (
            <div className="mb-6 p-4 rounded-2xl text-sm backdrop-blur-md bg-red-100/80 dark:bg-red-900/50 text-red-700 dark:text-red-400">
              {error}
            </div>
          )}

          {submitted && (
            <div className="mb-6 p-4 rounded-2xl text-sm backdrop-blur-md bg-green-100/80 dark:bg-green-900/50 text-green-700 dark:text-green-400">
              {t(lang, "forgotPassword.success")}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="forgot-email"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                Email
              </label>
              <input
                id="forgot-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="liquid-input"
                placeholder="your@email.com"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 liquid-btn-wine rounded-2xl font-semibold hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {t(lang, "forgotPassword.sending")}
                </>
              ) : (
                t(lang, "forgotPassword.submit")
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link
              href={withLang("/login", lang)}
              className="text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 underline text-sm liquid-glass inline-block px-4 py-2 rounded-full transition-all hover:scale-105"
            >
              {t(lang, "forgotPassword.backToLogin")}
            </Link>
          </div>
        </div>

        <div className="text-center mt-6">
          <Link
            href={withLang("/", lang)}
            className="text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 underline text-sm liquid-glass inline-block px-4 py-2 rounded-full transition-all hover:scale-105"
          >
            {t(lang, "login.backHome")}
          </Link>
        </div>
      </div>
    </div>
  );
}
