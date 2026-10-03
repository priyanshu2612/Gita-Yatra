# Gita Yatra (working name)

iOS-first Expo / React Native app built from the PRD in `Bhagavad_Gita_Spiritual_Learning_App_PRD.docx`.

## Run

```bash
cd app
npm install
npx expo start          # scan the QR code with Expo Go on an iPhone
npx expo start --web    # quick browser preview
npx tsc --noEmit        # typecheck
```

Xcode is not installed on this Mac (only Command Line Tools), so the iOS Simulator is unavailable. Use Expo Go on a phone, or install Xcode and run `npx expo run:ios`.

## Layout

- `src/app/` Expo Router screens: onboarding, tabs (Home, Bhakti Gyan, Saved, Profile), lesson, episode, paywall, practice, recall, info, data.
- `src/content/seed/*.v1.json` versioned seed content (10 lessons, 10 shloks, 6 collections, 12 episodes). Accessed only through `src/content/index.ts`.
- `src/logic/` entitlement (single source of truth for access), streak rules, date helpers.
- `src/state/` reducer + persisted store (AsyncStorage). Completion and rewards are idempotent.
- `src/player/` `PlaybackAdapter` interface and a placeholder "Preview narration" engine.
- `src/billing/` `BillingAdapter` interface and a sandbox mock.
- `src/analytics.ts` event interface, on-device only, strips free text.

## Not done yet (needs external input)

- Real video: no media file or ffmpeg was available. Implement `PlaybackAdapter` with expo-video and bundle a royalty-cleared clip.
- Real billing: replace `mockBilling` with StoreKit/RevenueCat and validate transactions on a backend.
- Content: all Sanskrit is traditional text but every gloss/script is an unreviewed draft. Needs editorial, rights and Hindi caption review.
- Pronunciation audio, cloud sync, account sign-in, analytics vendor, support backend for reports.
- Name, prices, bundle id (`com.example.gitayatra`) are placeholders.

## UI styles

Two looks live side by side; switch in Profile → Preferences → Look (default `TIDE_UI`). Style names and palettes are in `src/theme.ts`.

- `GAME_UI`: carrom-board look (walnut stage, maple board, coin nodes), Lexend font. Code: `src/ui/board.tsx`, `WoodScreen.tsx`, `YatraPath.tsx`.
- `TIDE_UI`: dusk-sky glass look (frosted sheets, luminous orbs, white pill actions), Figtree font. Code: `src/ui/tide.tsx`, `sky.tsx`.

Shared screens import `Coin`, `BoardFrame`, `PaperCard`, `StrikerButton` etc. from `board.tsx`, which switch on the active style. Proxima Nova is licensed; Figtree stands in (see `src/fonts.ts` to swap).
