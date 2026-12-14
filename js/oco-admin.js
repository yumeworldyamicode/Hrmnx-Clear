document.addEventListener("DOMContentLoaded",async()=>{
 const $=s=>document.querySelector(s),box=$("#oco-application-list"),message=$("#oco-review-message"),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const {data:{session}}=await clearSupabase.auth.getSession();
 if(!session){location.replace("auth.html?next=oco-admin.html");return;}
 async function load(){
  message.className="oco-review-message";message.textContent="Loading applications…";box.innerHTML="";
  const {data,error}=await clearSupabase.functions.invoke("oco-review-application",{body:{action:"list"}});
  if(error||data?.error){message.classList.add("error");message.textContent=data?.error||"You don’t have access to the OCO review queue.";return;}
  const apps=data.applications||[];message.textContent=apps.length?apps.length+" application"+(apps.length===1?"":"s")+" awaiting review.":"There are no pending OCO artist applications.";
  box.innerHTML=apps.map(a=>'<article class="oco-application-card" data-id="'+esc(a.id)+'"><div class="oco-application-top"><div><h2>'+esc(a.artist_name)+'</h2><div class="oco-application-meta">'+esc(a.profile_type)+' · '+esc(a.contact_email)+' · '+esc(new Date(a.submitted_at).toLocaleString())+'</div></div><span class="artist-verification-badge">Pending</span></div><p>'+esc(a.bio||"No bio supplied.")+'</p><div class="oco-application-links">'+(a.website_url?'<a href="'+esc(a.website_url)+'" target="_blank" rel="noopener noreferrer">Website</a>':"")+(a.social_links?.primary?'<a href="'+esc(a.social_links.primary)+'" target="_blank" rel="noopener noreferrer">Social profile</a>':"")+'</div><div class="oco-application-actions"><button class="approve" data-action="approve">Approve and create artist page</button><button data-action="reject">Reject</button></div></article>').join("");
  box.querySelectorAll("[data-action]").forEach(button=>button.addEventListener("click",()=>review(button.closest("[data-id]")?.dataset.id,button.dataset.action,button)));
 }
 async function review(id,action,button){
  if(!id)return;if(action==="reject"&&!confirm("Reject this OCO artist application?"))return;
  if(action==="approve"&&!confirm("Approve this artist and create their Clear/OCO artist page?"))return;
  button.disabled=true;const {data,error}=await clearSupabase.functions.invoke("oco-review-application",{body:{action,application_id:id}});
  if(error||data?.error){message.className="oco-review-message error";message.textContent=data?.error||"The application could not be updated.";button.disabled=false;return;}
  await load();
 }
 $("#oco-refresh").addEventListener("click",load);await load();
});