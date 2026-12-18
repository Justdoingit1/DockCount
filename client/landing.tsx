import { useRef, useState, useEffect, useLayoutEffect } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Play,
  Pause,
  Check,
  CornerUpLeft,
  ChevronDown,
} from "lucide-react";
import { Brand, GoodsIcon } from "./common";
import { fmt, totals } from "../shared/model";
import type { Order } from "../shared/model";
import records from "./receipts.json";
import "./landing.css";

const compact = "(max-width: 760px)";
const framing = () => (matchMedia(compact).matches ? "-mobile" : "");
const motion = "(prefers-reduced-motion: reduce)";

// The poster and the text tell the same story even if video is unavailable.
// Keep a user's pause separate from a temporary pause on scroll or tab change.
function DeliveryScene() {
  const player = useRef<HTMLVideoElement>(null);
  const shouldPlay = useRef(!matchMedia(motion).matches);
  const visible = useRef(true);
  const position = useRef(0);
  const [frame, setFrame] = useState(framing);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const stem = "/film/cartons" + frame;
  const poster = stem + ".jpg";

  function sync() {
    const el = player.current;
    if (!el) return;
    if (shouldPlay.current && visible.current && !document.hidden) {
      // A browser can require a gesture. Leave a working play control in that case.
      void el.play().catch(() => {});
    } else el.pause();
  }

  useLayoutEffect(() => {
    const view = matchMedia(compact);
    const reduced = matchMedia(motion);
    const resize = () => {
      const v = player.current;
      if (v && v.readyState >= 1) position.current = v.currentTime;
      setFrame(framing());
      setPlaying(false);
      setFailed(false);
    };
    const update = () => {
      shouldPlay.current = !reduced.matches;
      sync();
    };
    view.addEventListener("change", resize);
    // A resize between the first render and listener attachment must not leave
    // the original desktop poster on a phone with reduced motion.
    setFrame(framing());
    reduced.addEventListener("change", update);
    document.addEventListener("visibilitychange", sync);
    return () => {
      view.removeEventListener("change", resize);
      reduced.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  useEffect(() => {
    const v = player.current;
    if (!v) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        // If most of the frame has scrolled past, the captions alone
        // cannot tell the story. Resume when the scene is in view again.
        visible.current = entry.intersectionRatio >= 0.45;
        sync();
      },
      { threshold: 0.45 },
    );
    observer.observe(v);
    return () => observer.disconnect();
  }, [stem, failed]);

  return (
    <figure className="storyFilm" aria-label="Order DC 241">
      <div className="deliveryScene">
        {failed ? (
          <img
            src={poster}
            alt="Three cartons at 10 CKB each. The pepper carton has a crushed corner."
          />
        ) : (
          <video
            ref={player}
            aria-label="The shop accepts tomatoes and cucumbers. The supplier receives 20 CKB. The driver takes the crushed pepper carton back and the shop keeps 10 CKB."
            key={stem}
            muted
            playsInline
            loop
            disablePictureInPicture
            autoPlay={shouldPlay.current && visible.current && !document.hidden}
            poster={poster}
            preload={shouldPlay.current || position.current ? "auto" : "none"}
            onLoadedMetadata={(e) => {
              if (position.current)
                e.currentTarget.currentTime = position.current;
              position.current = 0;
              sync();
            }}
            onPlaying={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onError={(e) => {
              if (
                e.currentTarget.error ||
                e.target === e.currentTarget.lastElementChild
              )
                setFailed(true);
            }}
          >
            <source src={stem + ".mp4"} type="video/mp4" />
            <source src="/film/cartons.webm" type="video/webm" />
          </video>
        )}
      </div>
      {!failed && (
        <button
          type="button"
          className="sceneToggle"
          aria-label={playing ? "Pause delivery story" : "Play delivery story"}
          onClick={() => {
            shouldPlay.current = !playing;
            sync();
          }}
        >
          {playing ? (
            <Pause size={17} fill="currentColor" />
          ) : (
            <Play size={17} fill="currentColor" />
          )}
        </button>
      )}
    </figure>
  );
}

function Example() {
  const order = records.find((item) => item.order.id === "DC-241")!
    .order as Order;
  const amount = totals(order);
  return (
    <section className="wrap caseStudy" aria-labelledby="caseTitle">
      <div className="process">
        <h2 id="caseTitle">Who decides what gets paid?</h2>
        <ol>
          <li>
            <h3>The owner sets the limits.</h3>
            <p>
              Name the supplier and receiver. Approve the goods, prices and
              delivery window. Staff can’t raise the limit or change who gets
              paid.
            </p>
          </li>
          <li>
            <h3>The receiver checks each carton.</h3>
            <p>
              DockCount reserves each carton’s price on arrival. The supplier
              can check the amounts before unloading. The receiver confirms what
              to keep.
            </p>
          </li>
          <li>
            <h3>The supplier gets paid for accepted goods.</h3>
            <p>
              Only the damaged carton’s price stays on hold. Once the supplier
              accepts the return, the shop keeps that money. Both sides get one
              receipt.
            </p>
          </li>
        </ol>
        <details className="caseQuestion">
          <summary>
            What if the supplier disagrees? <ChevronDown size={18} />
          </summary>
          <p>
            The owner and supplier can agree to pay or release the amount on
            hold. If time runs out first, DockCount requests cancellation of the
            hold. The dispute stays open.
          </p>
        </details>
      </div>
      <div className="caseReceipt">
        <div className="caseHead">
          <strong>Delivery receipt</strong>
          <small>{order.ref}</small>
        </div>
        <div className="caseSupplier">Orchard Supply to Market Lane</div>
        <ul aria-label="Carton decisions">
          {order.lots.map((l) => (
            <li key={l.name}>
              <GoodsIcon name={l.name} />
              <strong>{l.name}</strong>
              <span className={l.state === "Paid" ? "kept" : "sentBack"}>
                {l.state === "Paid" ? (
                  <Check size={16} />
                ) : (
                  <CornerUpLeft size={16} />
                )}
                {l.state === "Paid" ? "Paid" : "Returned"}
              </span>
              <span className="caseAmount">{fmt(l.amount)} CKB</span>
            </li>
          ))}
        </ul>
        <div className="caseTotal">
          <strong>Paid to supplier</strong>
          <span className="caseAmount">{fmt(amount.paid)} CKB</span>
        </div>
        <div className="caseReturn">
          <span>Released to shop</span>
          <span className="caseAmount">{fmt(amount.released)} CKB</span>
        </div>
        <a href={"/receipts/" + order.id}>
          View full receipt <ArrowUpRight size={18} />
        </a>
      </div>
    </section>
  );
}

export function Landing() {
  return (
    <div className="landing">
      <header className="mast">
        <nav className="wrap" aria-label="Main">
          <Brand dark />
          <small className="environment">Fiber devnet</small>
          <a className="mastLink" href="#story">
            How it works
          </a>
          <a className="mastLink" href="/receipts">
            View receipts
          </a>
          <a className="button openApp" href="/app">
            Open app <ArrowUpRight size={19} />
          </a>
        </nav>
        <div className="wrap introduction">
          <div className="heroWords">
            <div className="overline">
              For independent grocers and their suppliers
            </div>
            <h1>
              One crushed carton.
              <br />
              <span>Pay for the other two.</span>
            </h1>
            <p>
              Set a spending limit before delivery. Your team can pay for the
              goods they accept and flag damage without waiting for a call.
            </p>
            <a className="button tryLink" href="/try">
              Try a delivery <ArrowRight size={20} />
            </a>
          </div>
          <DeliveryScene />
        </div>
      </header>
      <main id="story">
        <Example />
      </main>
    </div>
  );
}
