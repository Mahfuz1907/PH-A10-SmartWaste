/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    // Scaffold only: lint wiring comes later. Type checking still runs on `next build`.
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
