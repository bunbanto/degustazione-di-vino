"use client";

import { useState } from "react";
import CountrySelect from "@/components/CountrySelect";
import DrinkImageUploader from "@/components/DrinkImageUploader";
import { usePathname, useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import { cardsAPI, getApiErrorMessage } from "@/services/api";
import { withAuth } from "@/components/withAuth";
import {
  WINE_SWEETNESS,
  WINE_TYPES,
  getDrinkColorOptions,
  getDefaultColorForType,
  getWineTypeLabel,
  getWineColorLabel,
  getWineStyleLabel,
  isBeerDrinkType,
  isWineDrinkType,
  hasDrinkColorOptions,
} from "@/constants/wine";
import { t } from "@/i18n/i18n";
import { getLangFromPath, withLang } from "@/i18n/routeUtils";

function ClientAddCardPage() {
  const router = useRouter();
  const pathname = usePathname();
  const lang = getLangFromPath(pathname);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [processingImage, setProcessingImage] = useState(false);

  const [formData, setFormData] = useState<{
    name: string;
    type: string;
    sweetness: string;
    color: string;
    frizzante: boolean;
    unfiltered: boolean;
    winery: string;
    country: string;
    region: string;
    anno: number | "";
    alcohol: number;
    price: number;
    description: string;
    volume: number | "";
  }>({
    name: "",
    type: "wine",
    sweetness: "secco",
    color: "bianco",
    frizzante: false,
    unfiltered: false,
    winery: "",
    country: "",
    region: "",
    anno: "" as number | "",
    alcohol: 12,
    price: 0,
    description: "",
    volume: "" as number | "",
  });

  const [imageFile, setImageFile] = useState<File | null>(null);
  const showWineFields = isWineDrinkType(formData.type);
  const showBeerFields = isBeerDrinkType(formData.type);
  const showColorFields = hasDrinkColorOptions(formData.type);
  const colorOptions = getDrinkColorOptions(formData.type);

  const getDefaultAlcoholForType = (type: string) => {
    if (type === "beer") return 5;
    if (type === "liqueur") return 20;
    if (isWineDrinkType(type)) return 12;
    if (type === "other") return formData.alcohol;
    return 40;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (processingImage) return;
    setLoading(true);
    setError("");

    try {
      await cardsAPI.create(
        {
          ...formData,
          anno: formData.anno === "" ? undefined : formData.anno,
          volume:
            formData.volume === "" ? undefined : (formData.volume as number),

          color: showColorFields ? formData.color : "bianco",
          sweetness: showWineFields ? formData.sweetness : undefined,
          frizzante: showWineFields ? formData.frizzante : false,
          unfiltered: showBeerFields ? formData.unfiltered : false,
          region: showWineFields ? formData.region : undefined,
        },
        imageFile || undefined,
      );

      router.push(withLang("/cards", lang));
    } catch (err) {
      setError(getApiErrorMessage(err, t(lang, "status.createCardError")));
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: string, value: string | number | boolean) => {
    if (field === "type" && typeof value === "string") {
      setFormData((prev) => {
        const currentDefaultAlcohol =
          prev.type === "other"
            ? prev.alcohol
            : getDefaultAlcoholForType(prev.type);
        const nextDefaultAlcohol =
          value === "other" ? prev.alcohol : getDefaultAlcoholForType(value);

        return {
          ...prev,
          type: value,
          sweetness: isWineDrinkType(value) ? prev.sweetness : "",
          color: hasDrinkColorOptions(value)
            ? getDrinkColorOptions(value).includes(prev.color)
              ? prev.color
              : getDefaultColorForType(value)
            : "bianco",
          frizzante: isWineDrinkType(value) ? prev.frizzante : false,
          unfiltered: isBeerDrinkType(value) ? prev.unfiltered : false,
          alcohol:
            prev.alcohol === currentDefaultAlcohol
              ? nextDefaultAlcohol
              : prev.alcohol,
        };
      });
      return;
    }

    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="pt-8 pb-12 px-4">
        <div className="max-w-3xl mx-auto">
          {/* Header */}
          <div className="text-center mb-6 sm:mb-8">
            <h1 className="text-2xl sm:text-4xl font-serif font-bold text-rose-900 dark:text-rose-300 mb-2">
              {t(lang, "addcard.page.title")}
            </h1>
            <p className="text-sm sm:text-base text-rose-700 dark:text-rose-400">
              {t(lang, "addcard.subtitle")}
            </p>
          </div>

          {/* Form Card */}
          <div className="glass-card rounded-2xl p-4 sm:p-8 shadow-xl">
            {error && (
              <div className="bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-400 p-4 rounded-lg mb-6">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t(lang, "form.name")}
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => handleChange("name", e.target.value)}
                  className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-rose-300 dark:focus:ring-rose-600 focus:border-transparent bg-white/50 dark:bg-dark-700/50"
                  placeholder={t(lang, "form.example.wine")}
                />
              </div>

              {/* Type and Color Row */}
              <div
                className={`grid gap-6 ${
                  showColorFields ? "md:grid-cols-2" : "md:grid-cols-1"
                }`}
              >
                <div>
                  <label
                    htmlFor="add-card-type"
                    className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                  >
                    {t(lang, "filter.type")} *
                  </label>
                  <select
                    id="add-card-type"
                    value={formData.type}
                    onChange={(e) => handleChange("type", e.target.value)}
                    className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-rose-300 dark:focus:ring-rose-600 focus:border-transparent bg-white/50 dark:bg-dark-700/50"
                  >
                    {WINE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {getWineTypeLabel(type, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                {showColorFields && (
                  <div>
                    <label
                      htmlFor="add-card-color"
                      className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                    >
                      {t(lang, "filter.color")} *
                    </label>
                    <select
                      id="add-card-color"
                      value={formData.color}
                      onChange={(e) => handleChange("color", e.target.value)}
                      className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-rose-300 dark:focus:ring-rose-600 focus:border-transparent bg-white/50 dark:bg-dark-700/50"
                    >
                      {colorOptions.map((color) => (
                        <option key={color} value={color}>
                          {getWineColorLabel(color, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {showWineFields && (
                <div>
                  <label
                    htmlFor="add-card-sweetness"
                    className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                  >
                    {t(lang, "filter.sweetness")}
                  </label>
                  <select
                    id="add-card-sweetness"
                    value={formData.sweetness}
                    onChange={(e) =>
                      handleChange("sweetness", e.target.value)
                    }
                    className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-rose-300 dark:focus:ring-rose-600 focus:border-transparent bg-white/50 dark:bg-dark-700/50"
                  >
                    {WINE_SWEETNESS.map((sweetness) => (
                      <option key={sweetness} value={sweetness}>
                        {getWineStyleLabel(sweetness, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Frizzante Checkbox */}
              {showWineFields && (
                <div>
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className="relative">
                      <input
                        type="checkbox"
                        checked={formData.frizzante}
                        onChange={(e) =>
                          handleChange("frizzante", e.target.checked)
                        }
                        className="sr-only peer"
                      />
                      <div className="w-10 h-6 bg-gray-200 dark:bg-gray-600 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-rose-300 dark:peer-focus:ring-rose-900 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                    </div>
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300 group-hover:text-amber-700 dark:group-hover:text-amber-500 transition-colors">
                      Frizzante
                    </span>
                  </label>
                </div>
              )}

              {showBeerFields && (
                <div>
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className="relative">
                      <input
                        type="checkbox"
                        checked={formData.unfiltered}
                        onChange={(e) =>
                          handleChange("unfiltered", e.target.checked)
                        }
                        className="sr-only peer"
                      />
                      <div className="w-10 h-6 bg-gray-200 dark:bg-gray-600 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-rose-300 dark:peer-focus:ring-rose-900 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                    </div>
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300 group-hover:text-amber-700 dark:group-hover:text-amber-500 transition-colors">
                      {t(lang, "filter.unfiltered")}
                    </span>
                  </label>
                </div>
              )}

              {/* Country and Region Row */}
              <div
                className={`grid gap-6 ${
                  showWineFields ? "md:grid-cols-2" : "md:grid-cols-1"
                }`}
              >
                <div>
                  <label
                    htmlFor="add-card-country"
                    className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                  >
                    {t(lang, "form.country")}
                  </label>
                  <CountrySelect
                    inputId="add-card-country"
                    name="country"
                    value={formData.country}
                    lang={lang}
                    onChange={(country) => handleChange("country", country)}
                  />
                </div>

                {showWineFields && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      {t(lang, "form.region")}
                    </label>
                    <input
                      type="text"
                      value={formData.region}
                      onChange={(e) => handleChange("region", e.target.value)}
                      className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-rose-300 dark:focus:ring-rose-600 focus:border-transparent bg-white/50 dark:bg-dark-700/50"
                      placeholder={t(lang, "form.example.region")}
                    />
                  </div>
                )}
              </div>

              {/* Winery - Required */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {showWineFields
                    ? t(lang, "form.winery")
                    : t(lang, "form.producer")}
                </label>
                <input
                  type="text"
                  required
                  value={formData.winery}
                  onChange={(e) => handleChange("winery", e.target.value)}
                  className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-rose-300 dark:focus:ring-rose-600 focus:border-transparent bg-white/50 dark:bg-dark-700/50"
                  placeholder={
                    showWineFields
                      ? t(lang, "form.example.winery")
                      : t(lang, "form.example.producer")
                  }
                />
              </div>

              {/* Year, Alcohol, Volume and Price Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    {t(lang, "form.year")}
                  </label>
                  <input
                    type="number"
                    min="1900"
                    max="2030"
                    value={formData.anno}
                    onChange={(e) =>
                      handleChange(
                        "anno",
                        e.target.value === "" ? "" : parseInt(e.target.value),
                      )
                    }
                    className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-rose-300 dark:focus:ring-rose-600 focus:border-transparent bg-white/50 dark:bg-dark-700/50"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    {t(lang, "form.alcohol")}
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    max="100"
                    step="0.5"
                    value={formData.alcohol}
                    onChange={(e) =>
                      handleChange("alcohol", parseFloat(e.target.value))
                    }
                    className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-rose-300 dark:focus:ring-rose-600 focus:border-transparent bg-white/50 dark:bg-dark-700/50"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    {t(lang, "form.volume")}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={formData.volume}
                    onChange={(e) =>
                      handleChange(
                        "volume",
                        e.target.value === "" ? "" : parseFloat(e.target.value),
                      )
                    }
                    className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-rose-300 dark:focus:ring-rose-600 focus:border-transparent bg-white/50 dark:bg-dark-700/50"
                    placeholder="ml"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    {t(lang, "form.price")}
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={formData.price}
                    onChange={(e) =>
                      handleChange("price", parseFloat(e.target.value))
                    }
                    className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-rose-300 dark:focus:ring-rose-600 focus:border-transparent bg-white/50 dark:bg-dark-700/50"
                    placeholder={t(lang, "form.example.price")}
                  />
                </div>
              </div>

              {/* Image Upload */}
              <DrinkImageUploader
                lang={lang}
                previewVariant="wide"
                onImageChange={({ file }) => setImageFile(file)}
                onProcessingChange={setProcessingImage}
              />

              {/* Description */}
              <div>
                <label
                  htmlFor="add-card-description"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  {t(lang, "form.description")}
                </label>
                <textarea
                  id="add-card-description"
                  name="description"
                  rows={4}
                  value={formData.description}
                  onChange={(e) => handleChange("description", e.target.value)}
                  className="w-full px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-rose-300 dark:focus:ring-rose-600 focus:border-transparent bg-white/50 dark:bg-dark-700/50 resize-none"
                  placeholder={t(lang, "form.description.placeholder")}
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading || processingImage}
                className="w-full py-4 bg-gradient-to-r from-rose-600 to-rose-500 dark:from-rose-700 dark:to-rose-600 text-white rounded-lg font-semibold hover:from-rose-700 hover:to-rose-600 dark:hover:from-rose-600 dark:hover:to-rose-500 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading
                  ? t(lang, "login.loading")
                  : t(lang, "addcard.page.title")}
              </button>
            </form>
          </div>

          {/* Back Link */}
          <div className="text-center mt-6">
            <button
              onClick={() => router.back()}
              className="text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 underline text-sm"
            >
              {t(lang, "form.back")}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default withAuth(ClientAddCardPage);
