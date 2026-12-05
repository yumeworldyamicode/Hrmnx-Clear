# Clear

Clear is Hrmnx Entertainment's music listening service, with artist discovery, individual artist pages and a shared audio player.

## Stack
- HTML, CSS and JavaScript
- Supabase Auth and Postgres, shared with Nemawashi
- Three.js for the animated chrome logo and reflective 3D forms

## Current features
- Black and chrome visual direction
- Home page and artist directory
- Artist profile pages populated from In-Home Artist and verified InDesign Music records
- Public InDesign Music tracks included when the artist is a verified Hrmnx artist
- Dedicated email/password sign-in and sign-up page
- Shared Supabase session
- Audio player wired to the Clear media filename convention
- Search field intentionally remains a visual placeholder
- Playlist creation interface currently stored locally in the browser

## Current catalogue entries
- SEIUN - All For You (In-Home Song)
- Cinnasugar - Sacrifice (public InDesign Music publication)
- Harmonia - artist profile

These are catalogue records, not a claim that final WAV masters have already been uploaded.

## Audio and artwork files
Clear expects final, approved media in the Nemawashi repository at:

`app/clear/files/<artist>-<song-slug>.wav`
`app/clear/files/<artist>-<song-slug>.jpg`

Current expected filenames:
- `seiun-all-for-you.wav` and `seiun-all-for-you.jpg`
- `cinnasugar-sacrifice.wav` and `cinnasugar-sacrifice.jpg`

The artist pages and player already use these paths. Until the matching WAV exists, the player will indicate that the audio file has not been uploaded yet.

Only final, approved masters and matching artwork belong in this folder. Do not put DEM packages, unfinished demos or temporary exports there.

## Catalogue rules
Clear reads existing artist and song records. It does not duplicate or modify InDesign Music source records. It includes public InDesign Music entries only when the artist is already in the verified artist list.

## Authentication
Clear uses the shared Supabase Auth project. Add the deployed Clear site URL to Supabase Auth's allowed redirect URLs so email confirmation can return to Clear. The client uses only the project's publishable key.

## Run locally
Serve the repository root with a static web server and open `index.html`.
