import type { NextConfig } from "next";
import { execFileSync } from "node:child_process";

function buildVersion(): string {
    const ciSha = process.env.GITHUB_SHA?.trim().toLowerCase();
    if (ciSha && /^[a-f0-9]{7,64}$/.test(ciSha)) return ciSha;
    try {
        const gitSha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim().toLowerCase();
        if (/^[a-f0-9]{7,64}$/.test(gitSha)) return gitSha;
    } catch {
        // A source archive may not contain a Git checkout.
    }
    return new Date().toISOString().replace(/\D/g, '');
}

const appVersion = process.env.NODE_ENV === 'production' ? buildVersion() : '';

const nextConfig: NextConfig = {
    allowedDevOrigins: ['local-origin.dev', '*.local-origin.dev', 'localhost', '[::1]', '127.0.0.1', '[::ffff:127.0.0.1]', '0.0.0.0', '[::0]'],
    output: 'export',
    transpilePackages: ['@paulrobello/game-saves'],
    images: {
        unoptimized: true,
    },
    trailingSlash: true,
    env: {
        NEXT_PUBLIC_APP_VERSION: appVersion,
    },
};

export default nextConfig;
