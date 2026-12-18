import { useState, useEffect, useRef } from "react";
import {
  Camera,
  Check,
  ImagePlus,
  X,
  ArrowLeft,
  Flag as FlagIcon,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { fmt, names, quantity, reasons, sum } from "../shared/model";
import type { Choice, Order } from "../shared/model";
import { Money, Timing, Banner, GoodsIcon } from "./common";
import { api, base, errorText } from "./api";
import type { Send } from "./api";
type Flag = Extract<Choice, { kind: "flag" }>;
// Remove metadata before a guest photo leaves the device. The hosted
// walkthrough keeps only a small, single-frame JPEG with the guest session.
async function guestPhoto(file: File) {
  const invalid = new Error("Choose a JPEG, PNG or WebP up to 18 megapixels.");
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw invalid;
  const image = await createImageBitmap(file).catch(() => { throw invalid; });
  try {
    if (image.width * image.height > 18000000) throw invalid;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 960 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw invalid;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.64, 0.45]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      if (blob && blob.size <= 450000)
        return new File([blob], "lot.jpg", { type: "image/jpeg" });
    }
    throw invalid;
  } finally {
    image.close();
  }
}
function Photo({
  o,
  index,
  c,
  change,
  csrf,
  upload,
}: {
  o: Order;
  index: number;
  c: Flag;
  change: (v: Flag) => void;
  csrf: string;
  upload: (v: boolean) => void;
}) {
  const [err, error] = useState(""),
    [busy, set] = useState(false);
  const picker = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null);
  async function choose(file?: File) {
    if (!file) {
      error("Camera unavailable? Choose a file or continue without a photo.");
      return;
    }
    if (file.size > 4194304) {
      error("Choose a smaller photo, up to 4 MB.");
      return;
    }
    set(true);
    upload(true);
    error("");
    try {
      const uploadFile = o.sample ? await guestPhoto(file) : file;
      const { key } = await api(base(o) + "/photos/" + index, uploadFile, csrf);
      change({ ...c, photo: key });
    } catch (e) {
      error(errorText(e));
    } finally {
      set(false);
      upload(false);
    }
  }
  useEffect(() => {
    const el = camera.current;
    const cancel = () =>
      error("No photo added. Choose a file or continue without one.");
    el?.addEventListener("cancel", cancel);
    return () => el?.removeEventListener("cancel", cancel);
  }, []);
  function clear() {
    if (c.photo)
      void api(base(o) + "/photo/" + c.photo, undefined, csrf, "DELETE").catch(
        () => {},
      );
    change({ ...c, photo: undefined });
    error("");
  }
  return (
    <div>
      <div className="cluster files">
        {c.photo ? (
          <>
            <img
              alt="Attached evidence"
              src={"/api/" + base(o) + "/photo/" + c.photo}
              onError={() => error("Photo unavailable. Remove and try again.")}
            />
            <button type="button" className="text" onClick={clear}>
              <X size={18} /> Remove
            </button>
          </>
        ) : (
          <>
            <button
              className="text"
              type="button"
              onClick={() => camera.current?.click()}
            >
              <Camera size={18} />
              Take photo
            </button>
            <button
              className="text"
              type="button"
              onClick={() => picker.current?.click()}
            >
              <ImagePlus size={18} />
              {err ? "Retry upload" : "Choose file"}
            </button>
          </>
        )}
        {([camera, picker] as const).map((ref, i) => (
          <input
            key={i}
            hidden
            type="file"
            ref={ref}
            capture={i ? undefined : "environment"}
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        ))}
      </div>
      <p className="sub">
        {busy ? "Preparing photo…" : "Optional · JPEG, PNG or WebP up to 4 MB"}
      </p>
      <Banner error={err} />
    </div>
  );
}
export function Receive({
  o,
  send,
  busy,
  csrf,
  offline,
  error,
}: {
  o: Order;
  send: Send;
  busy: boolean;
  csrf: string;
  offline: boolean;
  error: string;
}) {
  const store = "dc-" + o.id + "-" + o.version;
  const [items, update] = useState<(Choice | null)[]>(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(store) || "null");
      if (d?.length === o.lots.length) return d;
    } catch {}
    return o.lots.map(() => null);
  });
  const [review, setReview] = useState(false),
    [upload, uploading] = useState(false);
  const [cutoff, time] = useState(false);
  useEffect(() => {
    const interval = setInterval(
      () => time(o.lots.some((l) => l.until <= Date.now() + 7000)),
      500,
    );
    return () => clearInterval(interval);
  }, [o]);
  useEffect(() => {
    try {
      sessionStorage.setItem(store, JSON.stringify(items));
    } catch {}
  }, [items, store]);
  useEffect(() => {
    if (offline || error) setReview(false);
  }, [offline, error]);
  const change = (i: number, c: Choice) =>
    update((old) => old.map((a, j) => (j === i ? c : a)));
  const accepts = o.lots.filter((_, i) => items[i]?.kind === "accept");
  const due = sum(accepts),
    left = items.filter((i) => !i).length;
  const scroll = () =>
    document.getElementById("check")?.scrollIntoView({ block: "start" });
  const setStep = (v: boolean) => {
    setReview(v);
    requestAnimationFrame(scroll);
  };
  async function submit() {
    if (await send({ type: "confirm", choices: items as Choice[] }))
      sessionStorage.removeItem(store);
  }
  return (
    <div className="check" id="check">
      <div className="checkhead">
        <small>{o.ref} &nbsp; / &nbsp; RECEIVER</small>
        <h2>{review ? "Review payment" : "Check the delivery"}</h2>
        <h3>{names[o.supplier]}</h3>
        <p>Market Lane approved up to {fmt(o.total)} CKB.</p>
        <div className="checks">
          <b className="good">
            <ShieldCheck size={17} />
            {o.lots.length} {o.lots.length === 1 ? "hold" : "holds"} verified
          </b>
          <Timing o={o} />
        </div>
        <div className="lotProgress" aria-hidden="true">
          {o.lots.map((l, i) => (
            <i key={i} className={items[i]?.kind} />
          ))}
        </div>
      </div>
      {o.lots.map((l, i) => {
        const c = items[i],
          flag = c?.kind === "flag" ? c : null;
        return (
          <fieldset
            key={i}
            className={"goods " + (review ? "chosen " : "") + (c?.kind || "")}
            disabled={busy || upload}
            aria-label={l.name}
          >
            <div className="productLine">
              <GoodsIcon name={l.name} />
              <div>
                <strong>{l.name}</strong>
                <p className="sub">
                  {quantity(l)}
                  {o.sample && i === 2 && !review && !c
                    ? " · Crushed corner"
                    : ""}
                </p>
              </div>
              <Money n={l.amount} />
            </div>
            {review ? (
              <p className={"decision " + (flag ? "review" : "good")}>
                {flag ? flag.reason + " · Leave held" : "Accepted · Pay"}
                {flag?.note && " · " + flag.note}
              </p>
            ) : (
              <>
                <div className="pair">
                  <button
                    className="secondary accept"
                    aria-pressed={c?.kind === "accept"}
                    onClick={() => change(i, { kind: "accept" })}
                  >
                    <Check size={18} />
                    Accept
                  </button>
                  <button
                    className="secondary flag"
                    aria-pressed={!!flag}
                    onClick={() =>
                      change(
                        i,
                        flag || {
                          kind: "flag",
                          reason: "Damaged",
                          note: o.sample && i === 2 ? "Crushed corner." : "",
                        },
                      )
                    }
                  >
                    <FlagIcon size={16} />
                    Flag issue
                  </button>
                </div>
                {flag && (
                  <div className="fields reason">
                    <label>
                      Issue
                      <select
                        value={flag.reason}
                        onChange={(e) =>
                          change(i, {
                            ...flag,
                            reason: e.target.value as Flag["reason"],
                            note:
                              flag.note === "Crushed corner." ? "" : flag.note,
                          })
                        }
                      >
                        {reasons.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Note (optional)
                      <textarea
                        rows={2}
                        maxLength={280}
                        value={flag.note}
                        onChange={(e) =>
                          change(i, { ...flag, note: e.target.value })
                        }
                      />
                    </label>
                    <Photo
                      {...{
                        o,
                        index: i,
                        csrf,
                        c: flag,
                        change: (v: Flag) => change(i, v),
                        upload: uploading,
                      }}
                    />
                  </div>
                )}
              </>
            )}
          </fieldset>
        );
      })}
      {review && (
        <>
          <p className="notice">
            {accepts.length
              ? "Only accepted lots will be paid."
              : "No payment will be requested."}{" "}
            {accepts.length !== items.length && "Issues stay held for review."}
          </p>
        </>
      )}
      <div className={"dock " + (review ? "reviewdock" : "")}>
        <Banner
          error={
            error ||
            (offline
              ? "Offline. Reconnect and recheck before payment."
              : cutoff
                ? "Window closed. Rechecking holds."
                : "")
          }
        />
        {review && (
          <button
            className="text edit"
            disabled={busy}
            onClick={() => setStep(false)}
          >
            <ArrowLeft size={18} /> Edit selections
          </button>
        )}
        <div className="between">
          <strong>{fmt(due)} to pay</strong>
          <strong>{fmt(BigInt(o.total) - due)} held</strong>
        </div>
        <p className="sub">Routing fee limit 0 CKB</p>
        <button
          disabled={!!left || busy || upload || offline || cutoff}
          onClick={() => (review ? void submit() : setStep(true))}
        >
          {busy
            ? "Checking holds…"
            : review
              ? due
                ? "Pay " + names[o.supplier] + " " + fmt(due) + " CKB"
                : "Confirm all issues · Pay 0 CKB"
              : left
                ? "Check " +
                  left +
                  " remaining " +
                  (left === 1 ? "lot" : "lots")
                : accepts.length
                  ? "Review " +
                    accepts.length +
                    " accepted lot" +
                    (accepts.length === 1 ? "" : "s")
                  : "Review all issues"}
          {!busy && !left && !review && <ArrowRight size={19} />}
        </button>
      </div>
    </div>
  );
}
