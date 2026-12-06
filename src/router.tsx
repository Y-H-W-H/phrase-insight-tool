import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    // The hydrated reader restores original-text anchors, not layout-dependent pixels.
    scrollRestoration: ({ location }) => !location.pathname.startsWith("/reader/"),
    defaultPreloadStaleTime: 0,
  });

  return router;
};
