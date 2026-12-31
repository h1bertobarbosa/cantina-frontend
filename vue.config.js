const { execSync } = require('child_process');
const { defineConfig } = require('@vue/cli-service')
const webpack = require('webpack');

const getLocalVersion = () => {
  try {
    const hash = execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] });
    return `dev@${hash.toString().slice(0, 5)}`;
  } catch {
    return 'dev';
  }
};

// O deploy informa a tag; fora dele, a versao e o commit atual
process.env.VUE_APP_VERSION = process.env.VUE_APP_VERSION || getLocalVersion();

module.exports = defineConfig({
  transpileDependencies: true,
  productionSourceMap: false,
  configureWebpack: {
    plugins: [
      new webpack.DefinePlugin({
        __VUE_OPTIONS_API__: true,
        __VUE_PROD_DEVTOOLS__: false,
        __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false, // Defina a flag faltante aqui
      }),
    ]
  }
})
