-- Correct the public-playlist audio policy to compare against the Storage object path.
-- Keep imported files readable only while a public playlist references them.
drop policy if exists "Public can read audio in public Clear playlists" on storage.objects;

create policy "Public can read audio in public Clear playlists"
on storage.objects
for select
to anon, authenticated
using (
  bucket_id = 'clear-user-audio'
  and exists (
    select 1
    from public.clear_user_playlists as playlist
    where playlist.is_public = true
      and playlist.user_id::text = (storage.foldername(storage.objects.name))[1]
      and exists (
        select 1
        from jsonb_array_elements(coalesce(playlist.songs, '[]'::jsonb)) as song(value)
        where coalesce(song.value->>'audioPath', song.value->>'audio_path') = storage.objects.name
      )
  )
);
