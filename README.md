# KwaraCare: Triage & Stock

KwaraCare is a phone app for primary health centres (PHCs) in Kwara State, Nigeria. It helps a nurse or community health worker do three jobs:

1. **Decide how urgent a patient is.** The app checks danger signs and vital signs and gives a Red, Yellow or Green result with clear next steps.
2. **Keep essential medicines in stock.** It tracks every batch and its expiry date, and alerts the state before a clinic runs out.
3. **Spot outbreaks early.** It looks across all clinics for a sudden rise in diarrhoea, fever, breathing problems or fever with rash.

It works by touch or by voice, and it keeps working without internet.

> Decision support for trained health workers. It does not replace clinical judgement.

---

## The problem

Rural PHCs in Kwara often have one health worker, patchy network coverage, and paper registers. Medicines run out without warning, a near-expiry box gets missed, and a seriously ill child can wait in the queue behind routine cases. The state finds out about stock-outs and disease clusters days or weeks later.

## What the app does

### For health workers (nurses, CHEWs, CHOs)

- **Step-by-step triage.** Four short steps: who the patient is, danger signs, other symptoms, then vital signs (temperature, blood pressure, pulse, oxygen level, weight, and arm measurement (MUAC) for children). The app gives:
  - **Red: Emergency.** Refer now, with first actions before transfer.
  - **Yellow: Priority.** See soon.
  - **Green: Routine.**
- **Voice assistant with follow-up questions.** Say "pregnant woman with fever" and the assistant asks only what is missing: bleeding? severe headache? fits? breathing? temperature? It stops asking the moment a danger sign makes the case Red, so an emergency is never held up. It works hands-free (the mic reopens after each question) or with Yes / No buttons in a noisy room.
- **Referral note.** A printable referral slip with symptoms, vitals and medicines already given, ready for the receiving hospital.
- **Medicines given during the visit.** It suggests medicines that match the symptoms. Recording them takes them out of stock automatically.
- **Stock with batches and expiry.** Every delivery is recorded with its batch number and expiry date. The oldest batch is used first. Items show warnings at 30, 60 and 90 days before expiry, and the home screen flags batches that expire within 30 days.
- **Outbreak warnings.** When the state warns an LGA, every clinic there sees the warning and what to do.

### For the officer-in-charge of a facility

- **Review tab:** approve restock requests, see today's Red cases, and see which batches to use first.

### For the State Health Coordinator

- **Alerts:** stock-outs, low stock and Red-flag patients across the state, with "Send restock", "Mark as seen" and "Resolve". Requests the facility has approved are marked.
- **Outbreak watch:**
  - For each LGA, it compares the last 3 days of cases with the 11 days before, for watery diarrhoea (possible cholera), fever (malaria or Lassa), breathing problems (pneumonia) and fever with rash (measles).
  - A sharp rise raises a **Watch** or an **Outbreak alert**, shown with 14-day trend bars, the advice to follow, and a schematic map of all 16 LGAs.
  - "Warn clinics" sends the alert to every clinic in that LGA.
- **Clinics:** a summary table by LGA (visits, Red cases, stock-outs, batches expiring soon) and a card for each clinic.
- **Share stock:** suggests moving spare stock from one clinic to a neighbour that has run out (same LGA first). One tap moves the stock with its batches.

### Works offline, installs like an app

- On first visit the whole app is cached, so it opens and works with no network at all.
- Chrome and Edge show an **Install app** button, which adds KwaraCare to the home screen.
- Changes made offline are counted ("Offline · 3 to sync") and confirmed when the connection returns.

---

## Try it

### Demo accounts

All PINs are **1234**.

| Staff ID | Who | What they see |
|---|---|---|
| KW-1001 | Aishat Yusuf, CHEW, Okelele PHC (Ilorin East) | Clinic app |
| KW-1002 | Ibrahim Bio, CHO, Kosubosu PHC (Baruten) | Clinic app, in the LGA with the outbreak |
| KW-1003 to KW-1005 | Nurses at Share, Lafiagi and Offa PHCs | Clinic app |
| KW-2001 | Kehinde Afolabi, Officer-in-charge, Okelele PHC | Clinic app plus the Review tab |
| KW-9001 | State Health Coordinator | State view: alerts, outbreaks, clinics, stock sharing |

### A 3-minute demo

1. **Coordinator (KW-9001) → Outbreaks.** Baruten shows an Outbreak alert for watery diarrhoea, about 2.8× the usual level. Edu is on Watch for breathing problems. Tap **Warn clinics in Baruten**.
2. **Sign out, sign in as KW-1002 (Baruten).** The warning is at the top of the home screen.
3. **Tap the mic and say "child with diarrhoea".** Answer the follow-up questions. Say "yes" to fits and the child is logged as Red immediately, with the referral steps read aloud.
4. **Open the patient → Medicines given.** Record ORS. Stock goes down, and if it falls below the reorder level the coordinator is alerted.
5. **Go offline** (airplane mode, or DevTools → Network → Offline) and keep working. The header shows changes waiting to sync. Go back online and they sync.

### Run it locally

You need Node.js 18 or later.

```bash
npm install
npm run dev        # development server at http://localhost:5173
```

To try offline mode and installing, use the production build. The service worker only runs there.

```bash
npm run build
npm run preview    # http://localhost:4173
```

Open the app once while online, then go offline and reload. Voice input needs Chrome or Edge. Speech output works in most browsers.

To start over with fresh demo data, open the account menu (your initials, top right) → **Reset demo data**.

---

## How it is built

| Part | Where |
|---|---|
| React 19, TypeScript, Vite, Tailwind CSS v4, Motion | |
| Triage rules (danger signs, vitals, SpO2 and MUAC thresholds) | `src/engine/triageEngine.ts` |
| Batches, expiry bands, first-expiry-first-out, transfer suggestions | `src/engine/stock.ts` |
| Outbreak detection and the LGA map layout | `src/engine/outbreak.ts` |
| Voice command parsing | `src/voice/intentParser.ts` |
| Voice follow-up questions | `src/voice/triageDialogue.ts` |
| Speech recognition and speech output (Web Speech API) | `src/hooks/useVoiceAgent.ts` |
| App state, saved in the browser (localStorage) | `src/store/useKwaraCareStore.ts` |
| Offline caching and install (vite-plugin-pwa / Workbox) | `vite.config.ts` |
| Screens | `src/components/` |

## Honest limits of this prototype

- **No server yet.** Each browser keeps its own data. "Sync" counts and confirms offline changes but does not send them anywhere, and the coordinator only sees clinics' data when using the same browser.
- **Demo sign-in only.** Staff IDs and PINs live in the browser and do not protect data. Real use needs server-side accounts (the planned FastAPI + JWT backend) and protected patient data.
- **Outbreak history is generated.** The 13 days before today are demo data with two planted signals. Today's numbers come from live triage. The thresholds are a simple rule for demonstration, not a validated surveillance method.
- **The LGA map is schematic.** Tiles sit in roughly the right place, not on real borders.
- **Clinical rules need review.** The triage rules follow common IMCI and maternal danger signs, but they must be checked by clinicians and the State Ministry of Health before any real use.

## Next steps

- A shared backend so clinics, the officer-in-charge and the state see the same live data.
- Real sync of offline changes.
- Yoruba, Hausa, Nupe and Baatonum voice prompts.
- A QR code on referral slips, with an "incoming patients" view for general hospitals.
- Stock-out prediction from how fast each clinic uses each medicine.
