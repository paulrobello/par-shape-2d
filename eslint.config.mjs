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
    // eslint-config-next 16.2.10) flags effects that call setState. The game
    // UI polls were migrated to useSyncExternalStore (ARC-009/ARC-022), so
    // GameCanvas is clean under this rule. It stays OFF because four editor-
    // side violations remain (PropertyPanel.tsx:151, SimulationControls.tsx:31,
    // ToolPalette.tsx:46, useDarkMode.ts:17) — re-enable after those are
    // migrated. Tracking in the ARC-009 follow-up.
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
