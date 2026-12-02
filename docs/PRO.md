# CoachCaptions Pro — spec (HYPOTHESIS, needs validation)

Date: 2026-12-03 · Method: Business Factory OS burndown

## What we do NOT do
Do not compete head-on with Captions.ai ($29.99 Max, 20M creators) or CapCut (free + $19.99 Pro) on templates/speed/mobile. Wedge is privacy + no-upload + zero server compute.

## Free (today)
- 5 min / 250 MB per clip, burned-in MP4, SRT/VTT download (new)
- All 37 tools free, no watermark
- On-device processing (needs internet once to load page + speech model; then no upload, no server compute)

## Pro hypothesis
- $49 lifetime OR $9/mo: longer clips (30 min), batch, custom looks, priority model (small/base boost), no 5-min cap
- Target buyer (HYPOTHESIS): freelancers/agencies handling client/NDA video who cannot upload to Kapwing/Veed; educators with lecture recordings; solo creators on slow connections
- Validation: waitlist + $5 deposit test. Need 20 emails / 5 deposits before building checkout. Enforce GO/ITERATE/KILL in BFOS.
- Do NOT build Stripe/Razorpay until waitlist signal.

## Fixes shipped this round
1. `vercel.json` — captions. -> caption. redirect (add both domains to Vercel project)
2. Home on-device banner (correct copy: needs internet to load; then no upload)
3. SRT/VTT export in editor
4. Time estimate before transcription (~0.55x duration)
5. Trim-before-caption tip

## Marketing test (7 days, ~₹0 spend)
- 3 Reddit/creator community posts showing DevTools/Network tab with zero uploads
- SEO tool pages already exist (/tools/*) — add "no upload / runs in browser" to meta
- Success: 500 targeted visitors -> 20 emails -> 5 Pro intent signals. Else park as SEO asset.
