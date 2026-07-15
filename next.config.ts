import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    allowedDevOrigins: ['local-origin.dev', '*.local-origin.dev', 'localhost', '[::1]', '127.0.0.1', '[::ffff:127.0.0.1]', '0.0.0.0', '[::0]'],
    output: 'export',
    images: {
        unoptimized: true,
    },
    trailingSlash: true,
};

export default nextConfig;
