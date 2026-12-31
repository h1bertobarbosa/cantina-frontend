import { createApp } from "vue";
import PrimeVue from "primevue/config";
import ToastService from "primevue/toastservice";
import "primeicons/primeicons.css";
import VueTheMask from "vue-the-mask";
import store from "./store";
import App from "./App.vue";
import router from "./router";
import "./assets/dashboard-theme.css";
import { vMaska } from "./directives/maska";
import { appPreset } from "./theme/preset";

const app = createApp(App);
app.directive("maska", vMaska);
app.use(store);
app.use(router);
app.use(VueTheMask);
app.use(PrimeVue, {
  theme: {
    preset: appPreset,
    options: {
      prefix: "p",
      // Sempre claro: por padrao o tema segue o modo escuro do sistema operacional
      darkModeSelector: false,
      // Em uma camada, o CSS do projeto vence o do PrimeVue, que e carregado depois
      cssLayer: true,
    },
  },
});
app.use(ToastService);

app.mount("#app");
