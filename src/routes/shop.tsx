import { createFileRoute, redirect } from "@tanstack/react-router";

// The standalone shop page was removed; old links land on the matching homepage section.
export const Route = createFileRoute("/shop")({
  beforeLoad: ({ search }) => {
    const filter = (search as { filter?: string }).filter;
    throw redirect({ to: "/", hash: filter === "singles" ? "singles" : "drops", replace: true });
  },
});
