document.addEventListener("DOMContentLoaded",async()=>{
 const db=window.clearSupabase,box=document.querySelector("#public-playlist-content"),id=new URLSearchParams(location.search).get("id");
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 if(!db||!id){box.textContent="Playlist not found.";return;}
 try{
  const {data:item,error}=await db.from("clear_user_playlists").select("id,user_id,name,description,cover,songs,is_public").eq("id",id).eq("is_public",true).maybeSingle();
  if(error)throw error;if(!item){box.textContent="This playlist is private or unavailable.";return;}
  document.title=item.name+" | Clear";
  const hero=el("div","playlist-hero"),cover=el("div","playlist-cover"),details=el("div","playlist-details");
  if(item.cover){const img=el("img");img.src=item.cover;img.alt="";cover.append(img);}else cover.textContent="♪";
  details.append(el("span","artist-type","Public playlist"),el("h1","",item.name),el("p","",item.description||""),el("span","playlist-meta",(item.songs||[]).length+" songs"));hero.append(cover,details);
  const list=el("section","content-section"),head=el("div","section-heading");head.append(el("h2","","Songs"));list.append(head);
  const rows=el("div","song-list");
  for(const song of (Array.isArray(item.songs)?item.songs:[])){const row=el("div","song-row"),art=el("div","song-cover"),copy=el("div","song-title");if(song.cover){const img=el("img");img.src=song.cover;img.alt="";art.append(img);}else art.textContent="";copy.append(el("strong","",song.title||"Untitled"),el("span","",song.artist||""));row.append(el("span","song-number",""),art,copy,el("span","song-album",song.releaseLabel||""));if(song.importId)row.append(el("span","song-album","Owner import"));rows.append(row);}
  if(!(item.songs||[]).length)rows.append(el("div","catalogue-empty","This playlist has no songs yet."));
  list.append(rows);box.replaceChildren(hero,list);
 }catch(error){console.error(error);box.textContent="Unable to load this playlist.";}
});