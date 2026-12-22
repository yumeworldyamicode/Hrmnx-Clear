-- Allow anonymous playback of imported audio only when its path is referenced by a public playlist.
drop policy if exists "Public can read audio in public Clear playlists" on storage.objects;
create policy "Public can read audio in public Clear playlists"
on storage.objects for select to anon, authenticated
using (
 bucket_id = 'clear-user-audio'
 and exists (
  select 1
  from public.clear_user_playlists p
  where p.is_public = true
    and p.user_id::text = (storage.foldername(name))[1]
    and exists (
      select 1
      from jsonb_array_elements(coalesce(p.songs, '[]'::jsonb)) as song
      where coalesce(song->>'audioPath', song->>'audio_path') = name
    )
 )
);
