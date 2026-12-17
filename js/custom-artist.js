document.addEventListener("DOMContentLoaded",async()=>{
 const db=window.clearSupabase,box=document.querySelector("#custom-artist-content"),params=new URLSearchParams(location.search),slug=params.get("slug"),subunitId=params.get("subunit");
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 if(!db||!slug){box.textContent="Artist not found.";return;}
 try{
  const {data:artist,error}=await db.from("clear_user_artists").select("id,name,slug,artist_type,bio,avatar_url,banner_url").eq("slug",slug).eq("is_public",true).maybeSingle();
  if(error)throw error;if(!artist){box.textContent="This artist page is unavailable.";return;}
  const [subs,aliases,releases]=await Promise.all([
   db.from("clear_user_artist_subunits").select("id,name,avatar_url").eq("parent_artist_id",artist.id),
   db.from("clear_user_artist_aliases").select("id,name").eq("artist_id",artist.id),
   db.from("clear_user_releases").select("id,title,release_type,cover_url,subunit_id").eq("artist_id",artist.id).eq("is_public",true).order("created_at",{ascending:false})
  ]);
  if(subs.error||aliases.error||releases.error)throw subs.error||aliases.error||releases.error;
  const subunit=subunitId?subs.data.find(s=>s.id===subunitId):null;
  if(subunitId&&!subunit){box.textContent="This subunit profile is unavailable.";return;}
  const isSubunit=!!subunit,profileName=isSubunit?artist.name+" "+subunit.name:artist.name;
  document.title=profileName+" | Clear";
  const hero=el("section","custom-artist-hero");if(artist.banner_url)hero.style.backgroundImage='linear-gradient(90deg,#050505e8,#05050560),url("'+artist.banner_url.replace(/["\\]/g,"")+'")';
  const avatar=el("div","custom-artist-avatar"),avatarUrl=isSubunit?subunit.avatar_url:artist.avatar_url;if(avatarUrl){const img=el("img");img.src=avatarUrl;img.alt=profileName;avatar.append(img);}else avatar.textContent=profileName.slice(0,1);
  const copy=el("div");copy.append(el("span","artist-type",isSubunit?"Subunit of "+artist.name:artist.artist_type),el("h1","",profileName),el("p","",isSubunit?"A subunit of "+artist.name:artist.bio||""));hero.append(avatar,copy);box.replaceChildren(hero);
  function section(title){const s=el("section","content-section"),head=el("div","section-heading");head.append(el("h2","",title));s.append(head);box.append(s);return s;}
  function releaseGrid(items,parent){const grid=el("div","release-grid");for(const item of items){const card=el("article","release-card"),cover=el("div","release-card-cover"),info=el("div","release-card-info");if(item.cover_url){const img=el("img");img.src=item.cover_url;img.alt="";cover.append(img);}else cover.textContent="";info.append(el("strong","",item.title),el("span","",item.release_type));card.append(cover,info);grid.append(card);}parent.append(grid);if(!items.length)parent.append(el("div","catalogue-empty","No releases have been added here yet."));}
  if(!isSubunit&&artist.artist_type==="group"&&subs.data.length){const s=section("Subunits"),grid=el("div","artist-grid");for(const item of subs.data){const card=el("a","artist-card"),image=el("div","artist-card-image"),info=el("div","artist-card-info");card.href="custom-artist.html?slug="+encodeURIComponent(artist.slug)+"&subunit="+encodeURIComponent(item.id);if(item.avatar_url){const img=el("img");img.src=item.avatar_url;img.alt=item.name;image.append(img);}else image.append(el("span","artist-fallback",item.name.slice(0,1)));info.append(el("strong","",artist.name+" "+item.name),el("span","","Subunit profile"));card.append(image,info);grid.append(card);}s.append(grid);}
  if(!isSubunit&&artist.artist_type!=="group"&&aliases.data.length){const s=section("Also known as"),p=el("p","artist-alias-list");aliases.data.forEach(item=>p.append(el("span","",item.name)));s.append(p);}
  if(!isSubunit&&artist.artist_type==="group"&&subs.data.length){const s=section("Subunit releases");for(const unit of subs.data){const group=el("div","subunit-release-group"),heading=el("h3","subunit-release-heading",artist.name+" "+unit.name),items=releases.data.filter(r=>r.subunit_id===unit.id);heading.style.margin="20px 0 10px";group.append(heading);releaseGrid(items,group);s.append(group);}}
  const ownReleases=isSubunit?releases.data.filter(r=>r.subunit_id===subunit.id):releases.data.filter(r=>!r.subunit_id);
  const releaseSection=section("Releases");releaseGrid(ownReleases,releaseSection);
 }catch(error){console.error(error);box.textContent="Unable to load this artist page.";}
});