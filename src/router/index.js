import { createWebHistory, createRouter, START_LOCATION } from "vue-router";
import { jwtDecode } from "jwt-decode";
import { openPage } from "../utils/openPage";

const auditAllowedEmail = "humberto.obarbosa@gmail.com";

const getTokenUser = () => {
  const accessToken = localStorage.getItem("accessToken");

  if (!accessToken) {
    return null;
  }

  try {
    const user = jwtDecode(accessToken);

    if (user.exp && user.exp * 1000 <= Date.now()) {
      localStorage.removeItem("accessToken");
      return null;
    }

    return user;
  } catch (error) {
    localStorage.removeItem("accessToken");
    return null;
  }
};

const routes = [
  {
    path: "/",
    redirect: "/signin",
  },
  {
    path: "/signup",
    component: () => import("../components/SignUp.vue"),
  },
  {
    path: "/signin",
    component: () => import("../components/SignIn.vue"),
  },

  {
    path: "/dashboard",
    component: () => import("../layouts/DashboardLayout.vue"),
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        component: () => import("../components/DashBoard.vue"),
      },
      {
        path: "products",
        component: () => import("../components/Products.vue"),
      },
      {
        path: "clients",
        component: () => import("../components/ClientsPage.vue"),
      },
      {
        path: "sales",
        component: () => import("../components/SalesPage.vue"),
      },
      {
        path: "billings",
        component: () => import("../components/Billings.vue"),
      },
      {
        path: "users",
        component: () => import("../components/UsersPage.vue"),
      },
      {
        path: "audit",
        component: () => import("../components/AuditLogs.vue"),
        meta: { requiresAudit: true },
      },
      {
        path: "/charge-history",
        name: "ChargeHistory",
        component: () => import("../components/ChargeHistory.vue"),
      },
      {
        path: "/docs",
        name: "Docs",
        component: () => import("../components/DocsPage.vue"),
      },
    ],
  },
  {
    path: "/:pathMatch(.*)*",
    component: () => import("../components/NotFoundPage.vue"),
  },
];

// Mesmo espaco do scroll-margin-top das secoes da Ajuda
const ANCHOR_OFFSET = 32;

const scrollBehavior = (to, from, savedPosition) => {
  if (savedPosition) return savedPosition;
  if (to.hash) return { el: to.hash, top: ANCHOR_OFFSET };
  if (to.path === from.path) return false;
  return { top: 0 };
};

const router = createRouter({
  history: createWebHistory(process.env.BASE_URL),
  routes: routes,
  linkActiveClass: "active",
  scrollBehavior,
});

const isMissingFileError = (error) =>
  error?.name === "ChunkLoadError" || error?.code === "CSS_CHUNK_LOAD_FAILED";

// Depois de um deploy, os arquivos das telas mudam de nome e a aba aberta nao os encontra.
// Na primeira navegacao a pagina acabou de carregar: recarregar de novo poderia nunca parar.
router.onError((error, to, from) => {
  if (isMissingFileError(error) && from !== START_LOCATION) {
    openPage(router.resolve(to.fullPath).href);
  }
});

router.beforeEach((to) => {
  const requiresAuth = to.matched.some((record) => record.meta.requiresAuth);
  const requiresAudit = to.matched.some((record) => record.meta.requiresAudit);
  const user = requiresAuth ? getTokenUser() : null;

  if (requiresAuth && !user) {
    // Se a rota requer autenticação e o usuário não está logado
    return "/signin";
  }

  if (requiresAudit && user?.email !== auditAllowedEmail) {
    return "/dashboard";
  }
});

export default router;
