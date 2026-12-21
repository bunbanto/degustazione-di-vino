/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "vine-cc3e9-api.web.app" },
      { protocol: "https", hostname: "firebasestorage.googleapis.com" },
      { protocol: "https", hostname: "storage.googleapis.com" },
      { protocol: "http", hostname: "localhost", port: "4000" },
      { protocol: "http", hostname: "127.0.0.1", port: "4000" },
    ],
  },
  async rewrites() {
    // Використовуємо змінну середовища для API URL
    const apiUrl = (
      process.env.NEXT_PUBLIC_API_URL || "https://vine-cc3e9-api.web.app"
    ).replace(/\/$/, "");
    const firebaseProjectId =
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "vine-cc3e9";
    const firebaseAuthHost = `https://${firebaseProjectId}.firebaseapp.com`;

    return [
      {
        source: "/api/:path*",
        destination: `${apiUrl}/:path*`,
      },
      {
        source: "/__/auth/:path*",
        destination: `${firebaseAuthHost}/__/auth/:path*`,
      },
      {
        source: "/__/firebase/:path*",
        destination: `${firebaseAuthHost}/__/firebase/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
