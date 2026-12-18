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

if (location.pathname === "/" && location.hash === "#delivery")
  location.replace("/try");

const path = location.pathname,
  home = path === "/" || path === "/index.html",
  trial = path === "/try",
  archive =
    path === "/example" ||
    path === "/receipts" ||
    path.startsWith("/receipts/"),
  receiptId = path === "/example" ? "DC-241" : path.split("/")[2];
function App() {
  const [session, set] = useState<Session>(),
    [order, load] = useState<Order>(),
    [err, error] = useState("");
  useEffect(() => {
    async function init() {
      if (home) return;
      const s = await api<Session>(trial ? "session?enter=1" : "session");
      if (path === "/app")
        return location.replace(s.mode === "public" ? "/try" : "/orders");
      const found = path.match(
        /^\/(?:orders|receive|supplier)\/([a-f0-9-]+)(?:\/receipt)?$/,
      );
      const id =
        found?.[1] ||
        (path === "/orders/new"
          ? new URLSearchParams(location.search).get("replace")
          : null);
      let page = trial
        ? "Try a delivery"
        : archive
          ? receiptId
            ? "Delivery receipt"
            : "Delivery receipts"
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
  return (
    <>
      {session ? <Header session={session} trial={trial} /> : null}
      {err ? (
        <main className="narrow">
          <Banner error={err} />
          <a href="/orders">All deliveries</a> · <a href="/">Home</a>
        </main>
      ) : !session ? (
        <p className="wrap loading" role="status">
          Opening delivery…
        </p>
      ) : archive ? (
        <Archive id={receiptId} />
      ) : trial ? (
        <Delivery initial={session.sample.order} session={session} />
      ) : !session.user ? (
        <SignIn session={session} />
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
        <main className="narrow">
          <h2>Page unavailable</h2>
          <a href="/">Return home</a>
        </main>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
