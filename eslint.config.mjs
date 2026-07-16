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
    // react-hooks/set-state-in-effect (new in eslint-plugin-react-hooks v7,
    // bundled with eslint-config-next 16.2.10) flags effects that call setState.
    // The game UI (ARC-009/ARC-022) and the four editor components — PropertyPanel,
    // SimulationControls, ToolPalette, useDarkMode — now derive from external
    // stores via useSyncExternalStore instead of subscribe + setState-in-effect,
    // so the rule is enforced.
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
