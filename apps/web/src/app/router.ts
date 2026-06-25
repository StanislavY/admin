import { createRouter, createWebHistory } from "vue-router";
import { hasSession } from "./session";
import LoginPage from "@/pages/LoginPage.vue";
import DashboardPage from "@/pages/DashboardPage.vue";
import LockersPage from "@/pages/LockersPage.vue";
import CellsPage from "@/pages/CellsPage.vue";
import OperationsPage from "@/pages/OperationsPage.vue";
import PurchasesPage from "@/pages/PurchasesPage.vue";
import IncidentsPage from "@/pages/IncidentsPage.vue";
import IncidentJournalPage from "@/pages/IncidentJournalPage.vue";
import ProductsPage from "@/pages/ProductsPage.vue";
import CouriersPage from "@/pages/CouriersPage.vue";
import EntityPage from "@/pages/EntityPage.vue";

const hiddenEntityTypeRedirects: Record<string, "lockers" | "cells" | "products"> = {
  locker: "lockers",
  cell: "cells",
  product: "products",
};

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/login",
      name: "login",
      component: LoginPage,
      meta: { publicRoute: true },
    },
    {
      path: "/",
      redirect: "/dashboard",
    },
    {
      path: "/dashboard",
      name: "dashboard",
      component: DashboardPage,
    },
    {
      path: "/lockers",
      name: "lockers",
      component: LockersPage,
    },
    {
      path: "/cells",
      name: "cells",
      component: CellsPage,
    },
    {
      path: "/operations",
      name: "operations",
      component: OperationsPage,
    },
    {
      path: "/purchases",
      name: "purchases",
      component: PurchasesPage,
    },
    {
      path: "/incidents",
      name: "incidents",
      component: IncidentsPage,
    },
    {
      path: "/incidents/journal",
      name: "incidents-journal",
      component: IncidentJournalPage,
    },
    {
      path: "/products",
      name: "products",
      component: ProductsPage,
    },
    {
      path: "/couriers",
      name: "couriers",
      component: CouriersPage,
    },
    {
      path: "/entity/:entityType/:entityId",
      name: "entity",
      component: EntityPage,
      props: true,
      beforeEnter: (to) => {
        const entityType = String(to.params.entityType ?? "").toLowerCase();
        const entityId = String(to.params.entityId ?? "").trim();
        const redirectRouteName = hiddenEntityTypeRedirects[entityType];

        if (redirectRouteName) {
          return { name: redirectRouteName };
        }

        if (entityType === "purchase") {
          return {
            name: "purchases",
            query: entityId.length > 0 ? { purchase_id: entityId } : undefined,
          };
        }

        return true;
      },
    },
  ],
});

router.beforeEach((to) => {
  if (to.meta.publicRoute) {
    return true;
  }

  if (!hasSession()) {
    return { name: "login" };
  }

  return true;
});
