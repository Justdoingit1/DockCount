import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { Header, Banner } from "./common";
import { Delivery } from "./delivery";
import { Orders, SignIn, NewOrder } from "./orders";
import { api, errorText } from "./api";
import type { Session } from "./api";
import { Archive } from "./archive";
import type { Order } from "../shared/model";
import "./style.css";
import "./workspace.css";
import { Landing } from "./landing";

const path = location.pathname.replace(/\/+$/, "") || "/",
  home = path === "/" || path === "/index.html",
  trial = path === "/try" || path === "/app",
  archive =
    path === "/example" ||
    path === "/receipts" ||
    path.startsWith("/receipts/"),
  receiptId = path === "/example" ? "DC-241" : path.slice("/receipts/".length),
  found = path.match(
    /^\/(?:orders|receive|supplier)\/([a-f0-9-]+)(?:\/receipt)?$/,
  ),
  privatePage = path === "/orders" || path === "/orders/new" || !!found;

if (home && location.hash === "#delivery") location.replace("/try");

function Unavailable() {
  return (
    <main className="narrow">
      <h1>Page unavailable</h1>
      <a className="button" href="/try">
        Open app
      </a>
      <p>
        <a href="/">Return home</a>
      </p>
    </main>
  );
}
function App() {
  const [session, set] = useState<Session>(),
    [order, load] = useState<Order>(),
    [err, error] = useState("");
  useEffect(() => {
    async function init() {
      if (home) return;
      // Receipts are bundled records. Reading them never requires a session.
      if (archive) {
        document.title =
          (receiptId ? "Delivery receipt" : "Delivery receipts") +
          " | DockCount";
        return;
      }
      if (!trial && !privatePage) {
        document.title = "Page unavailable | DockCount";
        return;
      }
      const s = await api<Session>(trial ? "session?enter=1" : "session");
      if (s.mode === "public" && privatePage) {
        if (path === "/orders") return location.replace("/try");
        document.title = "Page unavailable | DockCount";
        set(s);
        return;
      }
      const id =
        found?.[1] ||
        (path === "/orders/new"
          ? new URLSearchParams(location.search).get("replace")
          : null);
      let page = trial
        ? "Try a delivery"
        : !s.user
          ? "Sign in"
          : path === "/orders/new"
            ? "New order"
            : "Deliveries";
      if (s.user && id) {
        const o = await api<Order>("private/orders/" + encodeURIComponent(id));
        page =
          o.ref + " · " + (path.endsWith("receipt") ? "Receipt" : s.user.role);
        load(o);
      }
      document.title = page + " | DockCount";
      set(s);
    }
    void init().catch((e) => error(errorText(e)));
  }, []);
  if (home) return <Landing />;
  if (archive)
    return (
      <>
        <Header />
        <Archive id={receiptId} />
      </>
    );
  if (!trial && (!privatePage || session?.mode === "public"))
    return <Unavailable />;
  return (
    <>
      {session ? <Header session={session} trial={trial} /> : null}
      {err ? (
        <main className="narrow">
          <Banner error={err} />
          <a href={trial ? "/try" : "/orders"}>
            {trial ? "Try again" : "All deliveries"}
          </a>{" "}
          · <a href="/">Home</a>
        </main>
      ) : !session ? (
        <p className="wrap loading" role="status">
          Opening delivery…
        </p>
      ) : trial ? (
        <Delivery initial={session.sample.order} session={session} />
      ) : !session.user ? (
        <SignIn />
      ) : path === "/orders" ? (
        <Orders session={session} />
      ) : path === "/orders/new" ? (
        <NewOrder session={session} prev={order} />
      ) : order ? (
        <Delivery
          initial={order}
          session={session}
          receipt={path.endsWith("/receipt")}
        />
      ) : (
        <Unavailable />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
