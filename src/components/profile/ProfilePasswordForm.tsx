"use client";

import { useState } from "react";
import { t, type Lang } from "@/i18n/i18n";
import { authAPI, getApiErrorMessage } from "@/services/api";
import type { User } from "@/types";

interface ProfilePasswordFormProps {
  user: User;
  lang: Lang;
  onCancel: () => void;
  onUpdated: (user: User) => void;
}

export default function ProfilePasswordForm({
  user,
  lang,
  onCancel,
  onUpdated,
}: ProfilePasswordFormProps) {
  const hasPassword = user.hasPassword !== false;

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    setError("");

    if (newPassword.length < 6) {
      setError(t(lang, "profile.password.minLength"));
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(t(lang, "profile.password.mismatch"));
      return;
    }

    if (hasPassword && currentPassword === newPassword) {
      setError(t(lang, "profile.password.sameAsCurrent"));
      return;
    }

    setSaving(true);
    try {
      const response = await authAPI.changePassword({
        ...(hasPassword ? { currentPassword } : {}),
        newPassword,
        lang,
      });
      onUpdated(response.user);
    } catch (err) {
      setError(getApiErrorMessage(err, t(lang, "profile.password.error")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 pt-6 border-t border-rose-200/50 dark:border-rose-900/40 space-y-5 text-left"
    >
      <div>
        <h3 className="text-lg font-semibold text-rose-900 dark:text-rose-200">
          {hasPassword
            ? t(lang, "profile.password.title")
            : t(lang, "profile.password.setTitle")}
        </h3>
        {!hasPassword && (
          <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">
            {t(lang, "profile.password.setHint")}
          </p>
        )}
      </div>

      {error && (
        <div className="bg-red-100/80 dark:bg-red-900/50 text-red-700 dark:text-red-300 p-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      {hasPassword && (
        <div>
          <label
            htmlFor="profile-current-password"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
          >
            {t(lang, "profile.password.current")} *
          </label>
          <input
            id="profile-current-password"
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="liquid-input"
            placeholder="••••••••"
          />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="profile-new-password"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
          >
            {t(lang, "profile.password.new")} *
          </label>
          <input
            id="profile-new-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            maxLength={128}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="liquid-input"
            placeholder="••••••••"
          />
        </div>

        <div>
          <label
            htmlFor="profile-confirm-password"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
          >
            {t(lang, "profile.password.confirm")} *
          </label>
          <input
            id="profile-confirm-password"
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
      </div>

      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-5 py-2.5 rounded-xl liquid-glass text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100/60 dark:hover:bg-dark-700 transition-colors"
        >
          {t(lang, "profile.password.cancel")}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-xl liquid-btn-wine text-sm font-semibold disabled:opacity-50"
        >
          {saving
            ? t(lang, "profile.password.saving")
            : hasPassword
              ? t(lang, "profile.password.save")
              : t(lang, "profile.password.setSave")}
        </button>
      </div>
    </form>
  );
}
