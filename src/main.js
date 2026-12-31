import { createApp } from "vue";
import PrimeVue from "primevue/config";
import Aura from "@primeuix/themes/aura";
import ToastService from "primevue/toastservice";
import "primeicons/primeicons.css";
import VueTheMask from "vue-the-mask";
import store from "./store";
import App from "./App.vue";
import router from "./router";
import "./assets/dashboard-theme.css";
import vuetify from "./plugins/vuetify";
import { vMaska } from "./directives/maska";

const app = createApp(App);
app.directive("maska", vMaska);
app.use(store);
app.use(router);
app.use(VueTheMask);
app.use(PrimeVue, {
  theme: {
    preset: Aura,
    options: {
      prefix: "p",
      cssLayer: false,
    },
  },
});
app.use(ToastService);
app.use(vuetify);

app.mount("#app");
