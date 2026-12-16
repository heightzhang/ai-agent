/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@repo/ui', '@repo/contracts', '@repo/http'],
}

export default nextConfig