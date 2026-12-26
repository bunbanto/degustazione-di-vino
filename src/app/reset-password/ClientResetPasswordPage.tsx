"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { authAPI, getApiErrorMessage } from "@/services/api";
import { t } from "@/i18n/i18n";
import { getLangFromPath, withLang } from "@/i18n/routeUtils";

type TokenState = "checking" | "valid" | "invalid";

function ResetPasswordContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lang = getLangFromPath(pathname);
  const token = searchParams.get("token")?.trim() || "";

  const [tokenState, setTokenState] = useState<TokenState>("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [succeeded, setSucceeded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const verify = async () => {
      if (!/^[a-fA-F0-9]{64}$/.test(token)) {
        if (!cancelled) {
          setTokenState("invalid");
        }
        return;
      }

      setTokenState("checking");
      try {
        await authAPI.verifyResetToken(token);
        if (!cancelled) {
          setTokenState("valid");
        }
      } catch {
        if (!cancelled) {
          setTokenState("invalid");
        }
      }
    };

    verify();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setError("");

    if (password.length < 6) {
      setError(t(lang, "resetPassword.passwordMinLength"));
      return;
    }

    if (password !== confirmPassword) {
      setError(t(lang, "resetPassword.passwordMismatch"));
      return;
    }

    setLoading(true);
    try {
      await authAPI.resetPassword(token, password, lang);
      setSucceeded(true);
    } catch (err) {
      setError(getApiErrorMessage(err, t(lang, "status.genericError")));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="liquid-glass-heavy fluid-rounded-2xl sm:fluid-rounded-3xl p-5 sm:p-8 shadow-2xl">
      <h1 className="text-xl sm:text-2xl font-serif font-bold text-rose-900 dark:text-rose-200 mb-2 text-center">
        {t(lang, "resetPassword.page.title")}
      </h1>
      <p className="text-sm text-gray-600 dark:text-gray-300 text-center mb-6">
        {t(lang, "resetPassword.subtitle")}
      </p>

      {tokenState === "checking" && (
        <div className="py-8 text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-rose-600 mx-auto mb-3" />
          <p className="text-sm text-rose-700 dark:text-rose-300">
            {t(lang, "resetPassword.verifying")}
          </p>
        </div>
      )}

      {tokenState === "invalid" && (
        <div className="space-y-5 text-center">
          <div className="p-4 rounded-2xl text-sm backdrop-blur-md bg-red-100/80 dark:bg-red-900/50 text-red-700 dark:text-red-400">
            {t(lang, "resetPassword.invalidToken")}
          </div>
          <Link
            href={withLang("/forgot-password", lang)}
            className="inline-flex w-full items-center justify-center py-3.5 liquid-btn-wine rounded-2xl font-semibold hover:shadow-lg transition-all"
          >
            {t(lang, "resetPassword.requestNew")}
          </Link>
        </div>
      )}

      {tokenState === "valid" && succeeded && (
        <div className="space-y-5 text-center">
          <div className="p-4 rounded-2xl text-sm backdrop-blur-md bg-green-100/80 dark:bg-green-900/50 text-green-700 dark:text-green-400">
            {t(lang, "resetPassword.success")}
          </div>
          <Link
            href={`${withLang("/login", lang)}?reset=success`}
            className="inline-flex w-full items-center justify-center py-3.5 liquid-btn-wine rounded-2xl font-semibold hover:shadow-lg transition-all"
          >
            {t(lang, "resetPassword.backToLogin")}
          </Link>
        </div>
      )}

      {tokenState === "valid" && !succeeded && (
        <>
          {error && (
            <div className="mb-6 p-4 rounded-2xl text-sm backdrop-blur-md bg-red-100/80 dark:bg-red-900/50 text-red-700 dark:text-red-400">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="reset-password"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                {t(lang, "resetPassword.newPassword")}
              </label>
              <input
                id="reset-password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="liquid-input"
                placeholder="••••••••"
              />
            </div>

            <div>
              <label
                htmlFor="reset-password-confirm"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                {t(lang, "resetPassword.confirmPassword")}
              </label>
              <input
                id="reset-password-confirm"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                maxLength={128}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="liquid-input"
                placeholder="••••••••"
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
                  {t(lang, "resetPassword.submitting")}
                </>
              ) : (
                t(lang, "resetPassword.submit")
              )}
            </button>
          </form>
        </>
      )}

      <div className="mt-6 text-center">
        <Link
          href={withLang("/login", lang)}
          className="text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 underline text-sm liquid-glass inline-block px-4 py-2 rounded-full transition-all hover:scale-105"
        >
          {t(lang, "forgotPassword.backToLogin")}
        </Link>
      </div>
    </div>
  );
}

export default function ClientResetPasswordPage() {
  const pathname = usePathname();
  const lang = getLangFromPath(pathname);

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
        </div>

        <Suspense
          fallback={
            <div className="liquid-glass-heavy fluid-rounded-2xl sm:fluid-rounded-3xl p-8 shadow-2xl text-center">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-rose-600 mx-auto mb-3" />
              <p className="text-sm text-rose-700 dark:text-rose-300">
                {t(lang, "common.loading")}
              </p>
            </div>
          }
        >
          <ResetPasswordContent />
        </Suspense>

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
