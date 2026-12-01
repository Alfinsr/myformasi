/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Data diambil dari server saat runtime, bukan saat build.
  // Build tidak boleh gagal hanya karena BKN sedang 502.
  experimental: {
    serverActions: { bodyLimit: '2mb' }
  }
};
module.exports = nextConfig;
