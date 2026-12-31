import nextConfig from "@par-shape-2d/eslint-config";

const eslintConfig = [
  // `eslint .` lints everything; `next lint` (removed in Next 16) only covered
  // app source. Exclude Node build scripts and generated output to match.
  { ignores: ["scripts/**", ".next/**", "out/**"] },
  ...nextConfig,
  {
    rules: {
      "react-hooks/set-state-in-effect": "error",
      // ARC-010: no raw console.log/info in app code — route through DebugLogger
      // (which gates output behind DEBUG_CONFIG). warn/error are allowlisted
      // (legitimate runtime diagnostics). Diagnostic/sink utilities that use
      // console as their product carry a file-level eslint-disable.
      "no-console": ["error", { allow: ["warn", "error"] }],
    },
  },
];

export default eslintConfig;
