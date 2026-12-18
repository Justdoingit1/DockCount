# One crushed carton

The only video on the homepage tells the story of DC 241 in 19.6 seconds. It uses a sequence of generated photographs with camera moves, animated labels and a composited phone confirmation. The people and location are fictional. The phone is a visual explanation of the supplier's receipt. It does not document a native phone notification or a new transfer.

| Time | What the viewer sees | What happened in DC 241 |
| --- | --- | --- |
| 0–2.72 s | Three cartons, each priced at 10 CKB | All three holds were verified on arrival |
| 2.72–5.20 s | Close-up of the torn corner | The receiver identified damage to the peppers |
| 5.20–7.80 s | The other two cartons marked accepted | Only the peppers still needed review |
| 7.80–11.00 s | The supplier’s phone shows 20 CKB received | Tomatoes and cucumbers were both Paid / Success |
| 11.00–13.48 s | The supplier accepts the return | Orchard Supply agreed to take the pepper carton back |
| 13.48–16.00 s | The driver carries that carton to the truck | The return note records that the driver takes it back |
| 16.00–19.60 s | Two marked paid and one marked returned | The remaining 10 CKB was released, with no refund transfer |

The [renderer](../scripts/studio/cartons.mjs) checks lot names, amounts, states, references and both node outcomes against the [paired record](evidence/recording.json). The [homepage](../client/landing.tsx) uses the same redacted [receipt archive](../client/receipts.json) as the detailed receipt. The original brand assets and local fonts are unchanged.

## Playback

The page uses one inline video. The whole frame stays visible so the good cartons, damage and captions remain legible together. The [wide version](../public/film/cartons.mp4) is 1440 × 810. The [mobile version](../public/film/cartons-mobile.mp4) is 960 × 540, and [WebM](../public/film/cartons.webm) is a 1024 × 576 fallback. The downloadable edit is 1920 × 1080. The photographic source resolution varies by shot.

The player starts muted and loops. User pause persists across rotation. Reduced motion keeps the matching poster until play. If both video formats fail, the poster stays and the control disappears. The headline and receipt still explain the outcome.

## Rebuild

The finished files are included. To rebuild them from the included assets, install the locked Node dependencies and FFmpeg with H.264 and VP9 support. Run from the app folder. Set FFMPEG to the executable path if necessary.

```powershell
node scripts/studio/cartons.mjs ../DockCount-DC241.mp4
npm run build
```

The [four photographic scenes](../scripts/studio/story/return-story.png), [phone plate](../scripts/studio/story/phone.png) and [crushed corner](../public/film/inspection.png) are original project illustrations. The edit is silent, with the captions embedded in every version. Earlier stock footage and the miniature film are no longer served by the homepage.

## Previous productions

The [earlier screen recording](../public/film/walkthrough.mp4) documents a separate [DC 247 run](evidence/recording-247.json). The original miniature animation has a separate master. The site no longer loads the miniature set, chapters, audio score or expanded player. The optional steps below describe how to render the earlier animation, which writes its own files under public/film.

### Rebuild the earlier miniature animation

From the application directory install the locked Node dependencies, Python 3.11 with ModernGL, PyGLM and NumPy, and FFmpeg with H.264, AAC, VP9 and Opus support. The renderer requires an OpenGL 3.3 context. It was run on Intel Iris Xe. Allow space for the intermediate videos.

```powershell
python -m pip install moderngl==5.13.0 glcontext==3.2.0 pyglm==2.8.5 numpy==2.4.6
$env:STUDIO_OUT = Join-Path $env:TEMP "DockCount-market"
node scripts/studio/score.mjs
node scripts/studio/signs.mjs
$env:WIDTH = "3840"
python scripts/studio/cinema.py
$env:WIDTH = "2560"
python scripts/studio/cinema.py
node scripts/studio/finish.mjs
npm run build
```

[stage.py](../scripts/studio/stage.py) defines the meshes, lighting, shadows, depth of field and color treatment. [market_set.py](../scripts/studio/market_set.py) builds the truck, roadside and store. [cast.py](../scripts/studio/cast.py) controls the produce, damage, poses and hand positions. [cinema.py](../scripts/studio/cinema.py) stages the five camera moves. Pass `--proof 40 162 222 316 443` to render individual frames. The [texture atlas](../scripts/studio/signs.mjs) uses the original DockCount lockup and type. [finish.mjs](../scripts/studio/finish.mjs) adds captions, encodes web video variants and exports the scene thumbnails.

