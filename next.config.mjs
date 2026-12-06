/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // node-postgres runs only on the server; keep it out of the bundler.
  experimental: { serverComponentsExternalPackages: ["pg"] },
};

export default nextConfig;
