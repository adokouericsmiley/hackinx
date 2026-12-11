import next from "eslint-config-next";

/** Config ESLint à plat (Next 16). */
const eslintConfig = [
  ...next,
  {
    ignores: [".next/**", "node_modules/**", "out/**"],
  },
];

export default eslintConfig;
