module.exports = {
  root: true,
  env: {
    node: true,
    "vue/setup-compiler-macros": true, // <-- Importante para defineProps/defineEmits
  },
  globals: {
    // macros do Vue 3.3+, desconhecidas pelo eslint-plugin-vue 8
    defineModel: "readonly",
    defineOptions: "readonly",
  },
  extends: [
    "plugin:vue/vue3-recommended", // Ou vue3-essential, vue3-strongly-recommended
    "eslint:recommended",
    // Outras configurações que você possa ter (ex: Prettier, TypeScript)
  ],
  parser: "vue-eslint-parser", // <-- Parser principal para arquivos .vue
  parserOptions: {
    parser: "@babel/eslint-parser", // Ou '@typescript-eslint/parser' se usar TS
    ecmaVersion: 2021, // Ou mais recente
    sourceType: "module",
  },
  rules: {},
};
