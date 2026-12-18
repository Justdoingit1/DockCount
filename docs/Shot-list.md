# DC 247 · 75-second walkthrough

The supplied silent recording captures the private local Fiber devnet in Chromium. Three separately authenticated sessions represent the owner, receiver and supplier. The order evidence is in [recording-247.json](evidence/recording-247.json).

| Time | Screen and action | What to point out |
| --- | --- | --- |
| 0–11 s | Owner reviews three cartons and approves DC 247 | Orchard Supply, Mia Chen, the window, 30 CKB cap and zero routing allowance. No send at approval. |
| 11–19 s | Receiver confirms arrival | The server reserves each lot separately. Wait for verified holds. |
| 19–24 s | Supplier checks the order | Three held amounts and permission to unload. |
| 24–36 s | Receiver accepts tomatoes and cucumbers, flags peppers | Record the crushed corner. The note is human evidence. |
| 36–46 s | Review and confirm payment | Pay exactly 20 CKB. The recorder repeats the original request after confirmation. HTTP 409 is saved in the evidence file. |
| 46–57 s | Supplier reviews the note and agrees to return | Two payments stand. The original hold is cancelled without a refund transfer. |
| 57–63 s | Owner reopens the shared receipt | 20 paid, 10 released and 0 held. |
| 63–68 s | Expand the action history | Show the recorded rejection of the repeated confirmation. |
| 68–75 s | Open payment evidence | The two Paid/Success pairs and one Cancelled/Failed pair come from the two local nodes. |

For another take, use a new approval reference through DEMO_REF. Never record login credentials, private photos or raw node output.
