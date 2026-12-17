document.addEventListener("DOMContentLoaded", async () => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const home = $("#home-artists"), directory = $("#artist-directory"), songsBox = $("#home-songs");
  const fileBase = "https://raw.githubusercontent.com/yumeworldyamicode/Hrmnx-Nemawashi/main/app/clear/files/";
  const clearSupabase=window.clearSupabase;
  if(!clearSupabase){console.error("Clear Supabase client did not initialise.");return;}
  const coverUrl = path => !path ? null : /^https?:\/\//i.test(path) ? path : clearSupabase.storage.from("in-music-artwork").getPublicUrl(path).data.publicUrl;
  const slugify = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const tracks = [];
  const lines = value => Array.isArray(value) ? value : (Array.isArray(value?.rules) ? value.rules : Array.isArray(value?.lines) ? value.lines : Array.isArray(value?.synced_lyrics) ? value.synced_lyrics : []);
  const safeQuery = async (label, makeQuery, required = false) => {
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const result = await makeQuery();
        if (result.error) {
          if (required) throw result.error;
          console.warn("Clear catalogue query failed:", label, result.error);
        }
        return result;
      } catch (error) {
        lastError = error;
        const aborted = error?.name === "AbortError" || /aborted without reason|AbortError/i.test(String(error?.message || error));
        if (!aborted || attempt === 2) break;
        await new Promise(resolve => setTimeout(resolve, 300 * (attempt + 1)));
      }
    }
    if (required) throw lastError || new Error("Unable to load " + label);
    console.warn("Clear catalogue query unavailable:", label, lastError);
    return { data: [], error: lastError };
  };
  try {
    const [homeRes, verifiedRes, profileRes, songRes, demRes, clearProfileRes, releaseRes, producerProfilesRes, homeCreditsRes, ocoReleaseRes] = await Promise.all([
      safeQuery("artists", () => clearSupabase.from("artists").select("id,artist_name:name,slug,description,avatar_url,artist_type:in_home_artist_type,artist_profile_type,artist_origin,is_active:in_home_is_active").order("name"), true),
      safeQuery("verified artists", () => clearSupabase.from("in_music_verified_artists").select("user_id,artist_name,verified").eq("verified",true).order("artist_name")),
      safeQuery("public profiles", () => clearSupabase.from("in_music_public_profiles").select("user_id,display_name,username,avatar_url,bio")),
      safeQuery("home songs", () => clearSupabase.from("in_music_home_songs").select("id,title,artist_id,release_id,dem_slug,synced_lyrics,created_at,oco_track_id,oco_release_id").order("created_at",{ascending:false})),
      safeQuery("public demos", () => clearSupabase.from("indesign_dems").select("slug,title,artist,is_public,visibility,package_path,cover_path,contributions").eq("is_public",true).eq("visibility","public")),
      safeQuery("custom artist profiles", () => clearSupabase.from("clear_artist_profiles").select("artist_slug,artist_name,profile_type,avatar_url,banner_url,bio")),
      safeQuery("home releases", () => clearSupabase.from("in_music_home_releases").select("id,title,cover_url,release_type,artist_id")),
      safeQuery("producer profiles", () => clearSupabase.from("profiles").select("username,display_name,avatar_url,bio,profile_type").eq("profile_type","producer")),
      safeQuery("artist credits", () => clearSupabase.from("in_music_home_artist_credits").select("dem_slug,artist_id,credit_role,credit_note")),
      safeQuery("distributed OCO releases", () => clearSupabase.from("oco_releases").select("id,cover_path,release_type").eq("status","distributed"))
    ]);
    if(homeRes.error)throw homeRes.error;
    const customProfiles = new Map((clearProfileRes.data || []).map(p => [p.artist_slug,p]));
    const artists = new Map();
    (homeRes.data || []).forEach(a => {
      const custom = customProfiles.get(a.slug);
      const dbType = a.artist_profile_type || (a.artist_name.toLowerCase() === "seiun" ? "group" : (a.artist_type === "group" ? "group" : "soloist"));
      artists.set(a.slug,{id:a.id,slug:a.slug,name:custom?.artist_name || a.artist_name,bio:custom?.bio || a.description,avatar:custom?.avatar_url || a.avatar_url,banner:custom?.banner_url,type:custom?.profile_type || dbType,origin:a.artist_origin||"hrmnx",source:a.artist_origin==="oco"?"OCO":"Hrmnx"});
    });
    const profiles = new Map((profileRes.data || []).map(p => [p.user_id,p]));
    (verifiedRes.data || []).forEach(a => {
      const slug = slugify(a.artist_name), p = profiles.get(a.user_id) || {}, custom = customProfiles.get(slug), current = artists.get(slug) || {};
      artists.set(slug,{...current,slug,name:custom?.artist_name || a.artist_name,bio:custom?.bio || current.bio || p.bio || "",avatar:custom?.avatar_url || current.avatar || p.avatar_url,banner:custom?.banner_url || current.banner,type:custom?.profile_type || current.type || "soloist",source:"Verified artist"});
    });
    (producerProfilesRes.data || []).forEach(p => {
      const slug = slugify(p.username || p.display_name);
      if (!slug || artists.has(slug)) return;
      const custom = customProfiles.get(slug);
      artists.set(slug,{slug,name:custom?.artist_name || p.display_name || p.username,bio:custom?.bio || p.bio || "",avatar:custom?.avatar_url || p.avatar_url,banner:custom?.banner_url,type:custom?.profile_type || "producer",source:"Producer"});
    });
    const list = [...artists.values()];
    const typeLabel = type => type === "producer" ? "Producer" : type === "group" ? "Group" : "Soloist";
    const card = a => '<a class="artist-card" href="artist.html?slug='+encodeURIComponent(a.slug)+'"><div class="artist-card-image">'+(a.avatar?'<img src="'+esc(a.avatar)+'" alt="">':'<span class="artist-fallback">'+esc(a.name.slice(0,1))+'</span>')+'</div><div class="artist-card-info"><strong>'+esc(a.name)+'</strong><span>'+typeLabel(a.type)+(a.origin==="oco"?" · OCO Artist":"")+'</span></div></a>';
    if (home) home.innerHTML = list.slice(0,6).map(card).join("") || '<div class="catalogue-empty">No artists have been published yet.</div>';
    if (directory) directory.innerHTML = list.map(card).join("") || '<div class="catalogue-empty">No artists have been published yet.</div>';
    if (songsBox) {
      const demos = new Map((demRes.data || []).map(d => [d.slug,d]));
      const releases = new Map((releaseRes.data || []).map(r => [r.id,r]));
      const ocoReleases = new Map((ocoReleaseRes.data || []).map(r => [r.id,r]));
      for (const s of songRes.data || []) {
        const artist = list.find(a => a.id === s.artist_id);
        if (!artist) continue;
        const dem = s.dem_slug ? demos.get(s.dem_slug) : null;
        const release = s.release_id ? releases.get(s.release_id) : null;
        const ocoRelease = s.oco_release_id ? ocoReleases.get(s.oco_release_id) : null;
        const trackSlug = slugify(s.title);
        tracks.push({id:s.id,title:s.title,artist:artist.name,artistSlug:artist.slug,ocoTrackId:s.oco_track_id||null,lyricsSource:s.oco_track_id?"oco":null,lyrics:lines(s.synced_lyrics),packagePath:dem?.package_path || null,demSlug:dem?.slug || null,cover:coverUrl(dem?.cover_path) || coverUrl(release?.cover_url) || coverUrl(ocoRelease?.cover_path) || (dem ? null : (ocoRelease ? null : fileBase+artist.slug+"-"+trackSlug+".jpg")),contributions:[...(Array.isArray(dem?.contributions)?dem.contributions:[]),...(homeCreditsRes.data||[]).filter(c=>c.dem_slug===dem?.slug).map(c=>({name:(homeRes.data||[]).find(a=>a.id===c.artist_id)?.artist_name||"In-Home Artist",role:c.credit_role,note:c.credit_note}))],releaseLabel:dem ? "Demo" : (ocoRelease ? (({single:"Single",ep:"EP",album:"Album"})[ocoRelease.release_type]||"Release") : (release?.release_type || "Release"))});
      }
      for (const d of demRes.data || []) {
        const artist = list.find(a => a.name.toLowerCase() === String(d.artist || "").toLowerCase());
        if (!artist || tracks.some(s => s.artistSlug === artist.slug && s.title.toLowerCase() === d.title.toLowerCase())) continue;
        const trackSlug = slugify(d.title);
        tracks.push({id:d.slug,title:d.title,artist:artist.name,artistSlug:artist.slug,packagePath:d.package_path || null,demSlug:d.slug,cover:coverUrl(d.cover_path) || null,lyrics:[],contributions:d.contributions||[],releaseLabel:"Demo"});
      }
      songsBox.innerHTML = tracks.map((s,i) => '<div class="song-row"><span class="song-number">'+(i+1)+'</span><button class="song-play" data-song="'+i+'" aria-label="Play '+esc(s.title)+'"><svg aria-hidden="true"><use href="images/icons.svg#i-play"></use></svg></button><div class="song-cover">'+(s.cover?'<img src="'+esc(s.cover)+'" alt="">':'<svg aria-hidden="true"><use href="images/icons.svg#i-music"></use></svg>')+'</div><div class="song-title"><strong>'+esc(s.title)+'</strong><span>'+esc(s.artist)+'</span></div><span class="song-album">'+s.releaseLabel+'</span><a class="song-add" href="artist.html?slug='+encodeURIComponent(s.artistSlug)+'" aria-label="Open artist"><svg aria-hidden="true"><use href="images/icons.svg#i-arrow"></use></svg></a></div>').join("") || '<div class="catalogue-empty">No songs have been published yet.</div>';
      songsBox.querySelectorAll(".song-cover img").forEach((img,index) => img.addEventListener("error", async () => { const track=tracks[index];const assets=track?.packagePath?await window.clearDemAudio?.inspect(track).catch(()=>null):null;if(assets?.cover){track.cover=assets.cover;img.src=assets.cover;}else img.parentElement.innerHTML = '<svg aria-hidden="true"><use href="images/icons.svg#i-music"></use></svg>'; }, { once: true }));
      songsBox.querySelectorAll("[data-song]").forEach(b => b.addEventListener("click",() => window.clearPlayer?.play(tracks[Number(b.dataset.song)])));
      songsBox.querySelectorAll(".song-add").forEach((old,index) => { const button=document.createElement("button");button.className="song-add";button.type="button";button.setAttribute("aria-label","Add to playlist");button.innerHTML='<svg aria-hidden="true"><use href="images/icons.svg#i-plus"></use></svg>';button.addEventListener("click",()=>window.clearPlaylists?.choose(tracks[index]));old.replaceWith(button); });
      tracks.forEach(async (track,index) => { if (!track.packagePath) return; const assets=await window.clearDemAudio?.inspect(track).catch(error=>{console.warn("DEM assets unavailable",track.title,error);return null;}); if(!assets)return; if(assets.cover&&!track.cover){track.cover=assets.cover;const cover=songsBox.querySelectorAll(".song-cover")[index];if(cover)cover.innerHTML='<img src="'+esc(assets.cover)+'" alt="">';} if(assets.lyrics?.length)track.lyrics=assets.lyrics; });
    }
    window.clearArtists = list; window.clearTracks = songsBox ? tracks : []; window.clearQueue = window.clearTracks; window.clearPlayer?.setQueue(window.clearQueue);
  } catch (error) {
    console.error("Clear music catalogue failed to load:", error?.message || error, error);
    [home,directory,songsBox].filter(Boolean).forEach(el => el.innerHTML = '<div class="catalogue-empty">Music information could not be loaded. Please try again later.</div>');
  }
});
