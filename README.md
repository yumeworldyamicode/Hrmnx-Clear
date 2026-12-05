# Clear

Clear is Hrmnx Entertainment's music streaming home: a dedicated place to discover and listen to music released across the Hrmnx family.

## Project

- **Repository:** `yumeworldyamicode/Hrmnx-Clear`
- **Service:** Clear
- **Owner:** Hrmnx Entertainment
- **Frontend:** HTML, CSS and JavaScript
- **Backend:** Shared Hrmnx Supabase project

## Current foundation

- Responsive Clear interface with desktop sidebar and mobile layout
- Home and library views
- Playlist creation and editing interface
- Persistent player interface shell
- Search field intentionally presentational only; search is not implemented yet
- Shared Supabase client and session detection
- Clear favicon and custom visual identity

## Important integration principles

Clear should reference the original Hrmnx artist and release records rather than create duplicate artist/song records. Source audio must remain in its existing storage location unless a deliberate migration is planned and approved. Only released, playback-ready audio should be exposed in the public listening catalogue; InDesign demos and work-in-progress assets are not automatically eligible.

The catalogue and playlist persistence are not yet wired to production tables. The current playlist interactions are a frontend foundation and are not yet saved to the database.

## Run locally

Serve the repository with any static web server and open `index.html`. The Supabase JavaScript client is loaded from jsDelivr.

## Planned next stages

1. Inspect source table schemas and storage references for In-Home Songs, In-Home Artists and InDesign Music verified artists.
2. Build a safe, read-only catalogue layer over the existing source records.
3. Confirm which storage objects are final released WAV audio before enabling playback.
4. Add authenticated, user-owned playlist persistence with appropriate Row Level Security.
5. Connect artist profiles and Hrmnx ecosystem entry points.
