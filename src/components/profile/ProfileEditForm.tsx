"use client";

import { useRef, useState } from "react";
import { t, type Lang } from "@/i18n/i18n";
import { authAPI, getApiErrorMessage } from "@/services/api";
import { resizeAvatarImage, validateAvatarFile } from "@/lib/profileExtras";
import type { ProfileUpdateResult, User } from "@/types";

interface ProfileEditFormProps {
  user: User;
  lang: Lang;
  onCancel: () => void;
  onUpdated: (result: ProfileUpdateResult) => void;
}

export default function ProfileEditForm({
  user,
  lang,
  onCancel,
  onUpdated,
}: ProfileEditFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user.name || user.username || "");
  const [email, setEmail] = useState(user.email || "");
  const [bio, setBio] = useState(user.bio || "");
  const [avatar, setAvatar] = useState(user.avatar || "");
  const [saving, setSaving] = useState(false);
  const [avatarProcessing, setAvatarProcessing] = useState(false);
  const [error, setError] = useState("");

  const displayInitial =
    (name.trim() || user.email || "?")[0]?.toUpperCase() || "?";

  const handleAvatarFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const validationError = validateAvatarFile(file);
    if (validationError === "invalid-type") {
      setError(t(lang, "profile.edit.avatarInvalidType"));
      return;
    }
    if (validationError === "too-large") {
      setError(t(lang, "profile.edit.avatarTooLarge"));
      return;
    }

    setError("");
    setAvatarProcessing(true);
    try {
      const resizedDataUrl = await resizeAvatarImage(file, 256);
      setAvatar(resizedDataUrl);
    } catch {
      setError(t(lang, "profile.edit.error"));
    } finally {
      setAvatarProcessing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || avatarProcessing) return;

    setError("");
    setSaving(true);
    try {
      const result = await authAPI.updateProfile({
        name: name.trim(),
        email: email.trim(),
        bio: bio.trim(),
        avatar,
      });
      onUpdated(result);
    } catch (err) {
      setError(getApiErrorMessage(err, t(lang, "profile.edit.error")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 pt-6 border-t border-rose-200/50 dark:border-rose-900/40 space-y-5 text-left"
    >
      {error && (
        <div className="bg-red-100/80 dark:bg-red-900/50 text-red-700 dark:text-red-300 p-3 rounded-xl text-sm">
          {error}
        </div>
      )}

      {/* Avatar Upload */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          {t(lang, "profile.edit.avatar")}
        </label>
        <div className="flex flex-wrap items-center gap-4">
          {avatar ? (
            <img
              src={avatar}
              alt={name || user.email}
              className="w-16 h-16 rounded-full object-cover border-2 border-rose-300 dark:border-rose-700 shadow-md shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-rose-500 to-amber-500 flex items-center justify-center text-white text-xl font-serif shrink-0">
              {displayInitial}
            </div>
          )}

          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={avatarProcessing}
                className="px-4 py-2 rounded-xl liquid-glass text-sm font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100/60 dark:hover:bg-rose-900/40 transition-colors disabled:opacity-50"
              >
                {t(lang, "profile.edit.avatarUpload")}
              </button>
              {avatar && (
                <button
                  type="button"
                  onClick={() => setAvatar("")}
                  className="px-3 py-2 rounded-xl text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                >
                  {t(lang, "profile.edit.avatarRemove")}
                </button>
              )}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t(lang, "profile.edit.avatarHint")}
            </p>
          </div>
        </div>
      </div>

      {/* Name & Email */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="profile-edit-name"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
          >
            {t(lang, "profile.edit.name")} *
          </label>
          <input
            id="profile-edit-name"
            type="text"
            required
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="liquid-input"
          />
        </div>

        <div>
          <label
            htmlFor="profile-edit-email"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
          >
            {t(lang, "profile.edit.email")} *
          </label>
          <input
            id="profile-edit-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="liquid-input"
          />
        </div>
      </div>

      {/* Bio */}
      <div>
        <label
          htmlFor="profile-edit-bio"
          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
        >
          {t(lang, "profile.edit.bio")}
        </label>
        <textarea
          id="profile-edit-bio"
          rows={3}
          maxLength={300}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder={t(lang, "profile.edit.bioPlaceholder")}
          className="liquid-input resize-y"
        />
        <div className="text-right text-xs text-gray-400 mt-1">
          {bio.length}/300
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-5 py-2.5 rounded-xl liquid-glass text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100/60 dark:hover:bg-dark-700 transition-colors"
        >
          {t(lang, "profile.edit.cancel")}
        </button>
        <button
          type="submit"
          disabled={saving || avatarProcessing}
          className="px-6 py-2.5 rounded-xl liquid-btn-wine text-sm font-semibold disabled:opacity-50"
        >
          {saving ? t(lang, "profile.edit.saving") : t(lang, "profile.edit.save")}
        </button>
      </div>
    </form>
  );
}
