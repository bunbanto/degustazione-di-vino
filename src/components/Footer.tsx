"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { t } from "@/i18n/i18n";
import { getLangFromPath, withLang } from "@/i18n/routeUtils";

export default function Footer() {
  const pathname = usePathname();
  const lang = getLangFromPath(pathname);
  const currentYear = new Date().getFullYear();

  return (
    <footer className="!bg-rose-950 !text-rose-50 py-8 mt-auto relative overflow-hidden border-t border-rose-800/60">
      <div className="max-w-6xl mx-auto px-4 relative z-10">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6">
          <div className="bg-rose-900/80 border border-rose-700/60 px-4 py-2 rounded-2xl shadow-sm">
            <Link
              href={withLang("/", lang)}
              className="text-xl font-serif font-bold !text-white hover:!text-amber-200 transition-colors"
            >
              🍷 Degustazione di Vino
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <Link
              href={withLang("/cards", lang)}
              className="!text-rose-50 hover:!text-amber-200 transition-colors bg-rose-900/80 hover:bg-rose-800/90 border border-rose-700/60 px-4 py-1.5 rounded-full text-sm font-medium"
            >
              {t(lang, "footer.catalog")}
            </Link>
            <Link
              href={withLang("/login", lang)}
              className="!text-rose-50 hover:!text-amber-200 transition-colors bg-rose-900/80 hover:bg-rose-800/90 border border-rose-700/60 px-4 py-1.5 rounded-full text-sm font-medium"
            >
              {t(lang, "footer.login")}
            </Link>
          </div>
        </div>

        <div className="border-t !border-rose-800/70 pt-6 text-center">
          <div className="bg-rose-900/75 border border-rose-700/50 inline-block px-5 py-2 rounded-2xl sm:rounded-full max-w-full">
            <p className="font-serif italic !text-rose-100 text-sm sm:text-base">
              © {currentYear} Degustazione di Vino. {t(lang, "footer.copy")}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
