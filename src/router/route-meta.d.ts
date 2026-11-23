import type { RouteMeta as VueRouterRouteMeta } from "vue-router";

declare module "vue-router" {
  interface RouteMeta extends VueRouterRouteMeta {
    requiresAuth?: boolean;
    requiresAdmin?: boolean;
  }
}
