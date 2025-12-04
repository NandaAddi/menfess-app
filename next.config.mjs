/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      {
        source: '/u/:username', // Kalau ada yang buka link ini
        destination: '/',       // Arahkan ke halaman utama (tapi URL tetap)
      },
    ];
  },
};

export default nextConfig;
