import { definePreset } from "@primeuix/themes";
import Aura from "@primeuix/themes/aura";

const shades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

// Aura com o azul e os arredondamentos do sistema. Os raios vem de dashboard-theme.css
export const appPreset = definePreset(Aura, {
  semantic: {
    primary: Object.fromEntries(
      shades.map((shade) => [shade, `{blue.${shade}}`])
    ),
    formField: { borderRadius: "var(--app-control-radius)" },
    content: { borderRadius: "var(--app-control-radius)" },
    overlay: {
      select: { borderRadius: "var(--app-control-radius)" },
      popover: { borderRadius: "var(--app-control-radius)" },
      modal: { borderRadius: "var(--app-card-radius)" },
    },
    colorScheme: {
      light: {
        // {blue.600} e o mesmo azul de --app-primary
        primary: {
          color: "{primary.600}",
          hoverColor: "{primary.700}",
          activeColor: "{primary.800}",
        },
      },
    },
  },
  components: {
    card: { root: { borderRadius: "var(--app-card-radius)" } },
  },
});
