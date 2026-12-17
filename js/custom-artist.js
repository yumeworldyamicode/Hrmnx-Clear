document.addEventListener("DOMContentLoaded",async()=>{
 const db=window.clearSupabase,box=document.querySelector("#custom-artist-content"),slug=new URLSearchParams(location.search).get("slug");
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 if(!db||!slug){box.textContent="Artist not found.";return;}
 try{
  const {data:artist,error}=await db.from("clear_user_artists").select("id,name,slug,artist_type,bio,avatar_url,banner_url").eq("slug",slug).eq("is_public",true).maybeSingle();
  if(error)throw error;if(!artist){box.textContent="This artist page is unavailable.";return;}
  const [subs,aliases,releases]=await Promise.all([
   db.from("clear_user_artist_subunits").select("id,name,avatar_url").eq("parent_artist_id",artist.id),
   db.from("clear_user_artist_aliases").select("id,name").eq("artist_id",artist.id),
   db.from("clear_user_releases").select("id,title,release_type,cover_url").eq("artist_id",artist.id).eq("is_public",true).order("created_at",{ascending:false})
  ]);
  if(subs.error||aliases.error||releases.error)throw subs.error||aliases.error||releases.error;
  document.title=artist.name+" | Clear";
  const hero=el("section","custom-artist-hero");if(artist.banner_url)hero.style.backgroundImage='linear-gradient(90deg,#050505e8,#05050560),url("'+artist.banner_url.replace(/["\\\\]/g,"")+'")';
  const avatar=el("div","custom-artist-avatar");if(artist.avatar_url){const img=el("img");img.src=artist.avatar_url;img.alt=artist.name;avatar.append(img);}else avatar.textContent=artist.name.slice(0,1);
  const copy=el("div");copy.append(el("span","artist-type",artist.artist_type),el("h1","",artist.name),el("p","",artist.bio||""));hero.append(avatar,copy);box.replaceChildren(hero);
  function section(title){const s=el("section","content-section"),head=el("div","section-heading");head.append(el("h2","",title));s.append(head);box.append(s);return s;}
  if(artist.artist_type==="group"&&subs.data.length){const s=section("Subunits"),grid=el("div","artist-grid");for(const item of subs.data){const card=el("article","artist-card"),image=el("div","artist-card-image"),info=el("div","artist-card-info");if(item.avatar_url){const img=el("img");img.src=item.avatar_url;img.alt=item.name;image.append(img);}else image.append(el("span","artist-fallback",item.name.slice(0,1)));info.append(el("strong","",item.name),el("span","","Subunit"));card.append(image,info);grid.append(card);}s.append(grid);}
  if(artist.artist_type!=="group"&&aliases.data.length){const s=section("Also known as"),p=el("p","artist-alias-list");aliases.data.forEach(item=>p.append(el("span","",item.name)));s.append(p);}
  const releaseSection=section("Releases"),grid=el("div","release-grid");for(const item of releases.data){const card=el("article","release-card"),cover=el("div","release-card-cover"),info=el("div","release-card-info");if(item.cover_url){const img=el("img");img.src=item.cover_url;img.alt="";cover.append(img);}else cover.textContent="";info.append(el("strong","",item.title),el("span","",item.release_type));card.append(cover,info);grid.append(card);}releaseSection.append(grid);if(!releases.data.length)releaseSection.append(el("div","catalogue-empty","No releases have been added to this artist yet."));
 }catch(error){console.error(error);box.textContent="Unable to load this artist page.";}
});