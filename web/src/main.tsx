// The site's entry point. Routes are hash-based (#/person/I12), so links from earlier versions keep working.
import { StrictMode, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { createHashRouter, Navigate, Outlet, RouterProvider, useLocation } from "react-router";
import "./styles.css";
import { DataProvider, useData } from "./data";
import { useStrings } from "./i18n";
import { useTitle } from "./lib";
import { Shell } from "./Shell";
import { Stories } from "./pages/Stories";
import { Story } from "./pages/Story";
import { About } from "./pages/About";
import { NotFound } from "./pages/NotFound";
import { Home } from "./pages/Home";
import { Branch } from "./pages/Branch";
import { People } from "./pages/People";
import { Timeline } from "./pages/Timeline";

// The larger pages load when first opened.
const lazy = (load: () => Promise<{ [k: string]: ComponentType }>, name: string) => async () => ({ Component: (await load())[name] });
const TreeChart = lazy(() => import("./pages/TreeChart"), "TreeChart");
const Places = lazy(() => import("./pages/Places"), "Places");
const Place = lazy(() => import("./pages/Place"), "Place");
const Person = lazy(() => import("./pages/person/Person"), "Person");
const Research = lazy(() => import("./pages/research/Research"), "Research");
const Admin = lazy(() => import("./pages/admin/Admin"), "Admin");
const Sources = lazy(() => import("./pages/Sources"), "Sources");
const Source = lazy(() => import("./pages/Source"), "Source");
const Search = lazy(() => import("./pages/Search"), "Search");

/** The old map's address (#/map?branch=…) opens the Places page with the same filters. */
function MapRedirect() {
  return <Navigate to={`/places${useLocation().search}`} replace />;
}

function TreeRoot() {
  const { D } = useData();
  return D.people[D.home] ? <Outlet /> : <EmptyTree />;
}

function EmptyTree() {
  const S = useStrings();
  useTitle(S.common.nav.tree);
  return <div className="wrap page"><h1>{S.common.nav.tree}</h1><p>{S.common.emptyTree}</p></div>;
}

function Layout() {
  return <DataProvider><Shell><Outlet /></Shell></DataProvider>;
}

// Every page change scrolls to the top (Shell.tsx); stop the browser restoring an old position on back and forward.
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

const router = createHashRouter([{
  element: <Layout />,
  children: [
    { element: <TreeRoot />, children: [
      { path: "/", element: <Home /> },
      { path: "/tree", lazy: TreeChart },
      { path: "/tree/:id", lazy: TreeChart },
    ] },
    { path: "/branch/:key", element: <Branch /> },
    { path: "/people", element: <People /> },
    { path: "/timeline", element: <Timeline /> },
    { path: "/places", lazy: Places },
    { path: "/place/:key", lazy: Place },
    { path: "/map", element: <MapRedirect /> },
    { path: "/person/:id", lazy: Person },
    { path: "/research", lazy: Research },
    { path: "/research/:tab", lazy: Research },
    { path: "/admin", lazy: Admin },
    { path: "/admin/:tab", lazy: Admin },
    { path: "/sources", lazy: Sources },
    { path: "/source/:id", lazy: Source },
    { path: "/search", lazy: Search },
    { path: "/stories", element: <Stories /> },
    { path: "/story/:slug", element: <Story /> },
    { path: "/about", element: <About /> },
    { path: "*", element: <NotFound /> },
  ],
}]);

createRoot(document.getElementById("root")!).render(<StrictMode><RouterProvider router={router} /></StrictMode>);
