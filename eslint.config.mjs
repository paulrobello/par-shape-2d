// eslint-config-next ships native flat-config arrays per subpath, so we import
// them directly instead of routing through @eslint/eslintrc's FlatCompat shim
// (whose legacy validator crashes on current eslint-plugin-react).
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  // `eslint .` lints everything; `next lint` (removed in Next 16) only covered
  // app source. Exclude Node build scripts and generated output to match.
  { ignores: ["scripts/**", ".next/**", "out/**"] },
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    // This rule (new in eslint-plugin-react-hooks v7, bundled with
    // eslint-config-next 16.2.10) flags our intentional effects that subscribe
    // to external systems (event bus, StateManager, matchMedia) and seed
    // initial state. The event-driven architecture depends on this pattern;
    // migrating to useSyncExternalStore would be a separate refactor.
    rules: {
      "react-hooks/set-state-in-effect": "off",
      // ARC-010: no raw console.log/info in app code — route through DebugLogger
      // (which gates output behind DEBUG_CONFIG). warn/error are allowlisted
      // (legitimate runtime diagnostics). Diagnostic/sink utilities that use
      // console as their product carry a file-level eslint-disable.
      "no-console": ["error", { allow: ["warn", "error"] }],
    },
  },
];

export default eslintConfig;
