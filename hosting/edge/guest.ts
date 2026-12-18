import {Core, Problem} from "../../server/core.ts";
import {sampleTerms,amount,names,sum} from "../../shared/model.ts";

export const owner = { id: "owner", role: "owner" };
export const token = () => crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");

// The payment rail for this site is wholly simulated. Keep its bookkeeping
// separate from the order so the shared service has to observe both sides.
function guestRail(book) {
  return {
    destination: "simulation",
    async check() {},
    async issue(l) {
      l.until = Math.min(l.until, Date.now() + l.ttl*1000);
      book[l.hash] ??= {invoice:"Open", payment:"None", deadline:l.until};
      return "sample-" + l.hash;
    },
    async send(l) {
      const entry = book[l.hash];
      if (entry.invoice === "Open" && entry.deadline > Date.now()) {
        entry.invoice = "Received";
        entry.payment = "Inflight";
      }
    },
    async read(l) {
      const item = book[l.hash];
      if (item && item.deadline <= Date.now() && ["Open","Received"].includes(item.invoice)) {
        item.invoice = "Expired";
        if (item.payment === "Inflight") item.payment = "Failed";
      }
      return {invoice:item?.invoice??"None",payment:item?.payment??"None",fee:"0"};
    },
    async close(l,op) {
      const item=book[l.hash];
      if (op==="settle" && item.invoice==="Received" && item.deadline>Date.now()) {
        item.invoice="Paid";
        item.payment="Success";
      } else if (op==="cancel" && ["Open","Received"].includes(item.invoice)) {
        item.invoice="Cancelled";
        if (item.payment==="Inflight") item.payment="Failed";
      }
    }
  };
}

export class Guest extends Core {
  sample = true;
  now = Date.now;
  constructor(data) {
    super();
    this.data = data ?? {book:{},events:[],photos:{},csrf:token()};
    this.rail = guestRail(this.data.book);
    if (!data) this.create();
  }
  create() {
    const now = this.now(), t = sampleTerms(now);
    const lots = t.lots.map(l => {
      const hash = token();
      return {...l,hash,amount:String(amount(l)),reference:hash.slice(0,14),state:"Not funded",
        invoice:"None",payment:"None",fee:"0",checked:0,until:t.end,ttl:0};
    });
    const order = this.data.order = {
      id:crypto.randomUUID(),version:1,rev:1,ref:t.ref,approved:now,
      receiver:t.receiver,supplier:t.supplier,start:t.start,end:t.end,network:"Walkthrough",
      status:"Approved",lots,total:String(sum(lots)),sample:true,acting:"owner",destination:"simulation"
    };
    this.event(order,"Market Lane","Approved version 1 for "+names[t.receiver]);
  }
  lock(id,fn) { return fn(); } // isolated request, compare-and-swap at commit
  load(id) {
    if (this.data.order.id !== id) throw new Problem("Order unavailable.",404);
    return this.data.order;
  }
  view(o) {
    const {destination,began,lots,...rest}=o;
    return {...rest,history:this.data.events,
      lots:lots.map(({hash,box,address,ttl,intent,issued,sent,observed,attempted,...safe})=>safe)};
  }
  save(o,message,who="DockCount") {
    if (message) { o.rev++; this.event(o,who,message); }
    this.data.order=o;
  }
  event(o,who,message) {
    this.data.events.push({at:this.now(),who,message});
    if (this.data.events.length>500) throw new Problem("Start a new delivery to continue.",409);
  }
  photo(id,key,index) {
    return this.load(id) && this.data.photos[index]===key;
  }
}
