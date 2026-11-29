import { defineRouter } from "#q-app";
import { routes, handleHotUpdate } from "vue-router/auto-routes";
import {
  createMemoryHistory,
  createRouter,
  createWebHashHistory,
  createWebHistory
} from "vue-router";

import { useAuthStore } from "@/stores/auth";

/*
 * If not building with SSR mode, you can
 * directly export the Router instantiation;
 *
 * The function below can be async too; either use
 * async/await or return a Promise which resolves
 * with the Router instance.
 */

export default defineRouter(({ store /* , ssrContext */ }) => {
  const createHistory = import.meta.env.QUASAR_SERVER
    ? createMemoryHistory
    : import.meta.env.QUASAR_VUE_ROUTER_MODE === "history"
      ? createWebHistory
      : createWebHashHistory;

  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,

    // Leave this as is and make changes in quasar.conf.js instead!
    // quasar.conf.js -> build -> vueRouterMode
    // quasar.conf.js -> build -> publicPath
    history: createHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE)
  });

  // --- Auth guard ---
  // Pinia передаётся явно: роутер создаётся до app.use(store),
  // поэтому опираться на активный инстанс здесь нельзя.
  Router.beforeEach(to => {
    const auth = useAuthStore(store);
    const maintenanceMode = localStorage.getItem("maintenance_mode") === "1";
    const publicPages = ["/login", "/register"];

    // Режим «ведутся работы»: всех, кроме админов, отправляем на заглушку.
    // Залогиненного прихожанина при этом разлогиниваем — его токен на
    // бэкенде уже недействителен (сохранение настроек его аннулирует).
    // /login остаётся доступным — так админ может войти и выключить режим.
    if (
      maintenanceMode &&
      to.path !== "/maintenance" &&
      to.path !== "/login" &&
      !auth.isAdmin
    ) {
      if (auth.isAuthenticated) auth.clearAuth();
      return { path: "/maintenance" };
    }

    // Админ на странице заглушки — перенаправляем на главную.
    if (to.path === "/maintenance" && auth.isAdmin) {
      return { path: "/" };
    }

    if (to.meta.requiresAuth && !auth.isAuthenticated) {
      return { path: "/login", query: { redirect: to.fullPath } };
    }

    if (to.meta.requiresAdmin && !auth.isAdmin) {
      return { path: "/" };
    }

    // Redirect authenticated users away from login/register
    if (publicPages.includes(to.path) && auth.isAuthenticated) {
      return { path: "/" };
    }
  });

  // enable HMR for it
  if (import.meta.hot) {
    handleHotUpdate(Router);
  }

  return Router;
});
