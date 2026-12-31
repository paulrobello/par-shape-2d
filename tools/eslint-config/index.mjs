// Next's lint plugins need the TypeScript 6 compiler API and ESLint 9 peers.
// Resolve them here so the app can use the native TS 7 CLI and ESLint 10.
// ts-api-utils must resolve the same legacy API (see the root npm override).
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const nextConfig = [...nextCoreWebVitals, ...nextTypescript];
export default nextConfig;
