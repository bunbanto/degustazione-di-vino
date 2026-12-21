# 🍷 Degustazione di Vino

Вебзастосунок-каталог вина та інших напоїв на базі **Next.js 16 (App Router)**, **React 19** і **TypeScript**, розгорнутий разом із бекендом на **Firebase** (**Firebase App Hosting** + **Firebase Authentication**). Користувачі можуть досліджувати каталог із детальними фільтрами, оцінювати напої за 10-бальною шкалою, залишати коментарі, формувати список улюблених і додавати власні картки з автоматичним видаленням фону фото прямо в браузері.

🌐 **Продакшн:** [degustazione.app](https://degustazione.app)  
📡 **API (Swagger):** [vine-cc3e9-api.web.app/docs](https://vine-cc3e9-api.web.app/docs/)  
🛠️ **Репозиторій бекенду:** [bunbanto/vine-server](https://github.com/bunbanto/vine-server)

---

## Зміст

- [Основні можливості](#-основні-можливості)
- [Технологічний стек](#-технологічний-стек)
- [Маршрути застосунку](#-маршрути-застосунку)
- [Структура проєкту](#-структура-проєкту)
- [Змінні середовища](#-змінні-середовища)
- [Запуск локально](#-запуск-локально)
- [Деплой на Firebase App Hosting](#-деплой-на-firebase-app-hosting)
- [Скрипти](#-скрипти)
- [API та кешування](#-api-та-кешування)

---

## ✨ Основні можливості

- **Каталог напоїв з розширеним пошуком і фільтрацією**
  - Підтримка 10 категорій: `wine`, `beer`, `whiskey`, `brandy`, `gin`, `rum`, `liqueur`, `grappa`, `vodka`, `other`.
  - Специфічні атрибути: колір (`bianco`, `rosso`, `rosato` для вина; `light`, `dark` для пива), стиль вина (`secco`, `abboccato`, `amabile`, `dolce`), ознаки `Frizzante` і `Unfiltered`, об'єм (`ml`), міцність, рік, регіон, виробник, ціна.
  - Пошук за назвою, вибір країни з прапорами (`i18n-iso-countries` + `flag-icons`), фільтр за діапазоном цін і мінімальним рейтингом.
  - Сортування за назвою, ціною або рейтингом (`asc` / `desc`), пагінація та кнопка **«Випадковий напій»**.
- **Детальна картка напою та спільнота**
  - 10-бальне оцінювання з відображенням середнього балу, кількості голосів і оцінок окремих користувачів.
  - Пагіновані коментарі з можливістю додавання та видалення власних коментарів.
  - Модальне збільшення фото та збереження напоїв у «Мої улюблені».
  - Журнал редагувань адміністратора (`adminEdits`) із візуалізацією змін полів та зображень.
- **Додавання і редагування карток**
  - Завантаження зображень (`JPG`, `PNG`, `WebP` до `5 MB`) через вибір файлу або Drag & Drop.
  - Автоматичне **клієнтське видалення фону** за допомогою `@huggingface/transformers` (`onnx-community/ormbg-ONNX`).
  - Керування картками для автора картки або адміністратора.
- **Автентифікація та захист сесії**
  - Вхід і реєстрація за email/паролем, а також вхід через **Google (Firebase Authentication)**.
  - Проксування Firebase Auth handler (`/__/auth/*`, `/__/firebase/*`) у `next.config.js` для роботи OAuth на кастомному домені `degustazione.app`.
  - Перевірка активної сесії через `/auth/profile` у `withAuth` та `Navbar`, автоматичне очищення сесії та редірект на вхід при `401`.
- **Мультимовність (i18n) та SEO**
  - Повна локалізація інтерфейсу українською (`uk`), англійською (`en`, мова за замовчуванням) та італійською (`it`).
  - Автоматичний редірект маршрутів без мовного префікса через `src/proxy.ts`.
  - Динамічні метадані, `hreflang` alternates, `opengraph-image`, `twitter-image`, `robots.txt` та `sitemap.xml` (зі списком карток із API та fallback на статичні маршрути).
- **Продуктивність і UX**
  - Оформлення в стилі **Liquid Glass** із підтримкою світлої та темної теми (`ThemeContext` + анти-FOUC скрипт у `RootLayout`).
  - Оптимістичні оновлення рейтингів, улюбленого та коментарів із відкатом при помилці.
  - Локальний `HybridCache` у `localStorage` з TTL, stale-while-revalidate, дедуплікацією запитів і офлайн-fallback.

---

## 🛠 Технологічний стек

| Категорія | Технології |
| --- | --- |
| **Фреймворк і мова** | Next.js `16.1.6` (App Router, Proxy), React `19.2.4`, TypeScript `5.4.5` |
| **Стилізація** | Tailwind CSS `3.4.3`, PostCSS, Autoprefixer |
| **Стан і запити** | Zustand `5.0.10` (`persist`), Axios `1.13.5` |
| **Автентифікація** | Firebase JS SDK `12.19.0` (Firebase Authentication) |
| **Обробка зображень** | `@huggingface/transformers` `4.3.2` (`onnx-community/ormbg-ONNX`) |
| **Локалізація країн** | `i18n-iso-countries` `7.14.0`, `flag-icons` `7.6.0` |
| **Якість коду** | ESLint `9.23.0`, `eslint-config-next` `16.1.6` |
| **Хостинг** | Firebase App Hosting (Cloud Run) |

---

## 🧭 Маршрути застосунку

Усі користувацькі сторінки мають префікс мови: `/en`, `/uk` або `/it`. Кореневий шлях `/` перенаправляє на `/en` (мови за замовчуванням).

| Шлях | Опис | Доступ |
| --- | --- | --- |
| `/{lang}` | Головна сторінка | Публічний |
| `/{lang}/cards` | Каталог напоїв із фільтрами, сортуванням і пагінацією | Публічний |
| `/{lang}/cards/{id}` | Детальна сторінка напою, оцінки та коментарі | Публічний |
| `/{lang}/login` | Вхід, реєстрація та вхід через Google | Публічний |
| `/{lang}/favorites` | Обрані користувачем напої | Авторизований |
| `/{lang}/add-card` | Форма додавання нового напою | Авторизований |
| `/{lang}/profile` | Профіль користувача та статистика | Авторизований |
| `/sitemap.xml` | Динамічна мапа сайту | Публічний |
| `/robots.txt` | Правила індексації для пошукових систем | Публічний |
| `/opengraph-image`, `/twitter-image` | Динамічні OG/Twitter-зображення | Публічний |

---

## 📁 Структура проєкту

```text
.
├── apphosting.yaml           # Конфігурація Firebase App Hosting (ресурси Cloud Run та env)
├── firebase.json             # Налаштування Firebase App Hosting (backendId, ignore)
├── .firebaserc               # Прив'язка до Firebase-проєкту (vine-cc3e9)
├── next.config.js            # Remote image patterns і rewrites (/api, /__/auth, /__/firebase)
├── tailwind.config.js        # Палітри (wine, gold, dark) та налаштування темної теми
└── src/
    ├── proxy.ts              # Маршрутизація та редірект на мовний префікс (uk | en | it)
    ├── app/                  # Сторінки App Router, SEO-маршрути, error/not-found
    │   ├── [lang]/           # Локалізовані маршрути й generateMetadata
    │   ├── add-card/         # Сторінка створення картки
    │   ├── cards/            # Каталог і сторінки деталей [id]
    │   ├── favorites/        # Улюблені напої
    │   ├── login/            # Вхід / реєстрація / Google OAuth
    │   └── profile/          # Особистий кабінет
    ├── components/           # UI-компоненти (Navbar, Footer, FilterPanel, WineCard, модалки тощо)
    │   └── wine-card/        # Декомпозовані підкомпоненти картки та хук стану
    ├── constants/            # Типи, кольори, стилі напоїв і поля сортування
    ├── contexts/             # ThemeContext (світла / темна тема)
    ├── i18n/                 # Словники uk/en/it, локалі та утиліти маршрутів
    ├── lib/                  # HybridCache, OptimisticUpdateManager, Firebase init, SEO, хуки
    ├── services/             # Axios API-клієнт (authAPI, cardsAPI, cacheUtils, інтерцептори)
    ├── store/                # Zustand store (useUserStore)
    ├── types/                # TypeScript інтерфейси
    └── utils/                # Прапори країн та видалення фону зображень
```

---

## 🔐 Змінні середовища

Базовий шаблон знаходиться у файлі [`.env.example`](.env.example).

| Змінна | Призначення | Значення за замовчуванням / приклад |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Базовий URL бекенд API | `https://vine-cc3e9-api.web.app` |
| `NEXT_PUBLIC_SITE_URL` | Канонічний URL сайту для SEO та `sitemap.xml` | `https://degustazione.app` |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Web API Key проєкту Firebase | `your_firebase_web_api_key` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Auth-домен Firebase (`degustazione.app` на проді, `*.firebaseapp.com` локально) | `vine-cc3e9.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | ID проєкту Firebase | `vine-cc3e9` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Firebase Storage bucket | `vine-cc3e9.firebasestorage.app` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Sender ID проєкту Firebase | `your_sender_id` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | App ID вебзастосунку Firebase | `your_firebase_app_id` |

> **Примітка:** якщо `NEXT_PUBLIC_FIREBASE_*` не задано, кнопка входу через Google покаже повідомлення про відсутність конфігурації Firebase, але решта функціоналу (каталог, вхід за паролем) працюватиме.

---

## 🚀 Запуск локально

Потрібен **Node.js** (рекомендовано LTS `20+`) та **npm**.

1. **Клонуйте репозиторій і встановіть залежності:**

   ```bash
   git clone https://github.com/bunbanto/degustazione-di-vino.git
   cd degustazione-di-vino
   npm install
   ```

2. **Створіть `.env.local` на основі `.env.example`:**

   ```bash
   cp .env.example .env.local
   ```

   Заповніть Firebase-параметри та вкажіть адресу API:

   ```env
   NEXT_PUBLIC_API_URL=https://vine-cc3e9-api.web.app
   ```

   Для локального бекенду задайте, наприклад:

   ```env
   NEXT_PUBLIC_API_URL=http://localhost:4000
   ```

3. **Запустіть dev-сервер:**

   ```bash
   npm run dev
   ```

   Застосунок буде доступний за адресою [http://localhost:3000](http://localhost:3000).

---

## ☁️ Деплой на Firebase App Hosting

Проєкт налаштовано для деплою на **Firebase App Hosting** (`vine-cc3e9`, backend ID `degustazione-di-vino`):

- [`firebase.json`](firebase.json) визначає `backendId`, `rootDir` і виключення для деплою.
- [`apphosting.yaml`](apphosting.yaml) задає конфігурацію Cloud Run (`cpu: 1`, `memoryMiB: 1024`, `minInstances: 0`, `maxInstances: 100`, `concurrency: 80`) та змінні середовища для `BUILD` і `RUNTIME`.
- [`next.config.js`](next.config.js) налаштовує:
  - `images.remotePatterns` для Cloudinary, Unsplash, Firebase API (`vine-cc3e9-api.web.app`), Firebase Storage (`firebasestorage.googleapis.com`, `storage.googleapis.com`) та локального сервера (`localhost:4000`).
  - `rewrites` для `/__/auth/:path*` і `/__/firebase/:path*` (коректна робота Firebase Google Sign-In на власному домені `degustazione.app`) та `/api/:path*`.

Для ручного деплою через Firebase CLI:

```bash
npx -y firebase-tools@latest deploy
```

---

## 📜 Скрипти

| Команда | Опис |
| --- | --- |
| `npm run dev` | Запуск сервера розробки Next.js |
| `npm run build` | Production-збірка застосунку |
| `npm run start` | Запуск зібраного production-сервера |
| `npm run lint` | Перевірка коду ESLint у директорії `src` |
| `npm test` | Запуск unit- та інтеграційних тестів (`node --test`) |

---

## 🔌 API та кешування

Клієнт API описано в [`src/services/api.ts`](src/services/api.ts) (`authAPI`, `cardsAPI`, `cacheUtils`):

- **Авторизація:** `/auth/register`, `/auth/login`, `/auth/google`, `/auth/profile` (GET/PUT). Приватні запити передають `Authorization: Bearer <token>` із `localStorage`.
- **Картки та взаємодія:** `/cards` (фільтрація, пагінація, CRUD із `FormData` для зображень), `/cards/{id}/rate`, `/cards/{id}/comments`, `/favorites` та `/favorites/{id}`.
- **Кешування (`HybridCache`):** зберігає дані в `localStorage` із префіксом `wine-cache:`, контролем версії (`1.0.0`) та лімітом розміру `10 MB` (TTL: `5 хв` для списку карток і коментарів, `10 хв` для картки, `2 хв` для улюблених).
