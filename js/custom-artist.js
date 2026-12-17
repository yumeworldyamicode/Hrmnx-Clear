document.addEventListener("DOMContentLoaded",async()=>{
 const db=window.clearSupabase,box=document.querySelector("#custom-artist-content"),slug=new URLSearchParams(location.search).get("slug");
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 if(!db||!slug){box.innerHTML='<div class="catalogue-empty">Artist not found.</div>';return;}
 try{
  const {data:artist,error}=await db.from("clear_user_artists").select("id,name,slug,artist_type,bio,avatar_url,banner_url").eq("slug",slug).eq("is_public",true).maybeSingle();
  if(error)throw error;if(!artist){box.innerHTML='<div class="catalogue-empty">This artist page is unavailable.</div>';return;}
  const [subs,aliases,releases]=await Promise.all([
   db.from("clear_user_artist_subunits").select("id,name,avatar_url").eq("parent_artist_id",artist.id),
   db.from("clear_user_artist_aliases").select("id,name").eq("artist_id",artist.id),
   db.from("clear_user_releases").select("id,title,release_type,cover_url").eq("artist_id",artist.id).eq("is_public",true).order("created_at",{ascending:false})
  ]);
  if(subs.error||aliases.error||releases.error)throw subs.error||aliases.error||releases.error;
  document.title=artist.name+" | Clear";
  const banner=artist.banner_url?'background-image:linear-gradient(90deg,#050505e8,#05050560),url("'+esc(artist.banner_url)+'")':'';
  box.innerHTML='<section class="custom-artist-hero" style="'+banner+'"><div class="custom-artist-avatar">'+(artist.avatar_url?'<img src="'+esc(artist.avatar_url)+'" alt="">':esc(artist.name.slice(0,1)))+'</div><div><span class="artist-type">'+esc(artist.artist_type)+'</span><h1>'+esc(artist.name)+'</h1><p>'+esc(artist.bio||"")+'</p></div></section>'+
   (artist.artist_type==="group"&&subs.data.length?'<section class="content-section"><div class="section-heading"><h2>Subunits</h2></div><div class="artist-grid">'+subs.data.map(x=>'<article class="artist-card"><div class="artist-card-image">'+(x.avatar_url?'<img src="'+esc(x.avatar_url)+'" alt="">':'<span class="artist-fallback">'+esc(x.name.slice(0,1))+'</span>')+'</div><div class="artist-card-info"><strong>'+esc(x.name)+'</strong><span>Subunit</span></div></article>').join("")+'</div></section>':"')+
   (artist.artist_type!=="group"&&aliases.data.length?'<section class="content-section"><div class="section-heading"><h2>Also known as</h2></div><p class="artist-alias-list">'+aliases.data.map(x=>'<span>'+esc(x.name)+'</span>').join("")+'</p></section>':"")+
   '<section class="content-section"><div class="section-heading"><h2>Releases</h2></div><div class="release-grid">'+releases.data.map(x=>'<article class="release-card"><div class="release-card-cover">'+(x.cover_url?'<img src="'+esc(x.cover_url)+'" alt="">':'<svg><use href="images/icons.svg#i-music"></use></svg>')+'</div><div class="release-card-info"><strong>'+esc(x.title)+'</strong><span>'+esc(x.release_type)+'</span></div></article>').join("")+'</div>'+(releases.data.length?"":'<div class="catalogue-empty">No releases have been added to this artist yet.</div>')+'</section>';
 }catch(error){console.error(error);box.innerHTML='<div class="catalogue-empty">Unable to load this artist page.</div>';}
});