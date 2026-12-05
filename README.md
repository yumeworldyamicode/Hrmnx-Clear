# Clear

Clear is Hrmnx Entertainment's music listening service, with artist discovery, individual artist pages and a shared audio player.

## Stack
- HTML, CSS and JavaScript
- Supabase Auth, Postgres and Storage, shared with Nemawashi
- Three.js for the animated chrome logo and reflective 3D forms
- JSZip for reading published InDesign DEM packages

## Current features
- Black and chrome visual direction with a matching SVG favicon
- Custom SVG icon set
- Home page and artist directory
- Artist pages populated from In-Home Artist and verified InDesign Music records
- Public InDesign Music demos included when the artist is in the Hrmnx catalogue
- DEM package audio extraction, including decoding Nemawashi PRODEM v1 PCM audio
- Existing InDesign artwork reused from its original Storage path; linked release artwork is used as a fallback
- Demos are labelled as **Demo** releases rather than Single, EP or Album
- Synced lyrics are read from the existing In-Home song records and displayed in the right-side lyrics panel when timing data exists
- Nemo-address login through a server-side alias resolver and the shared Supabase Auth accounts
- Clear-specific artist profiles with Producer, Group or Soloist type, banner, profile image and bio
- Artist profile edits are stored separately from InDesign Music public profiles
- Shared Supabase session
- Search field intentionally remains a visual placeholder
- Playlist creation interface currently stored locally in the browser

## Current catalogue entries
- SEIUN - All For You (In-Home Song)
- Cinnasugar - Sacrifice (public InDesign Music publication)
- Harmonia - artist profile

These are catalogue records, not a claim that every demo has a final release master or synced lyrics.

## Audio and artwork files
Clear still supports approved final masters in the Nemawashi repository at:

`app/clear/files/<artist>-<song-slug>.wav`
`app/clear/files/<artist>-<song-slug>.jpg`

For published InDesign demos, Clear reads the existing `indesign_dems.package_path` object from the `indesign-dems` bucket. If the package contains a PRODEM file, Clear decodes it in the browser for playback. It does not copy or move the original DEM package.

When `cover_path` exists, Clear uses the original image from `in-music-artwork`. It also checks the linked In-Home release artwork before using the Nemawashi file convention.

Only final, approved masters and matching artwork belong in `app/clear/files/`. Do not put unrelated drafts or temporary exports there.

## Catalogue rules
Clear reads existing artist and song records. It does not duplicate or modify InDesign Music source records. It includes public InDesign Music entries only when the artist is already in the verified artist list. DEMs are displayed as Demo releases.

## Authentication and artist profiles
The Clear sign-in field accepts a Nemo address. A private alias table resolves it to the existing Supabase Auth account without returning the account's underlying email address to the browser. The Edge Function validates the supplied password against Supabase Auth; passwords are not stored in Clear.

Nemo aliases are synchronised from verified artist identities, artist-user links and producer accounts. An artist needs an existing linked Supabase Auth account before the alias can be used.

Clear-specific profile details are stored in `clear_artist_profiles`, separate from `in_music_public_profiles`. Profile artwork is stored in the `clear-artist-artwork` bucket. Row-level security restricts profile edits to the account linked to that artist identity.

## Run locally
Serve the repository root with a static web server and open `index.html`.


## Catalogue and playback updates
- Clear reads the InDesign DEM ZIP manifest and extracts the declared audio asset, including PRODEM files, instead of guessing audio filenames.
- Synced lyric rules in the DEM manifest are loaded into the player; embedded LYRDEM files are also parsed when present.
- Embedded DEM artwork is used when the published artwork object is missing.
- Search covers artists, songs, demos and releases.
- Browse pages are available for Demos, Albums, Singles and EPs.
- Song rows include Add to playlist actions.
- Playlist artwork can be uploaded and changed in the playlist editor. Playlist metadata and artwork remain browser-local, like the current playlist implementation.
