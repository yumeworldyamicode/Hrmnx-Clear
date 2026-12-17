(()=>{
 if(window.clearPersistentNavigation)return;window.clearPersistentNavigation=true;
 function installImportLink(){
  const nav=document.querySelector(".primary-nav");
  if(!nav||nav.querySelector("[data-clear-import-link]"))return;
  const a=document.createElement("a");a.className="nav-link";a.href="import.html";a.dataset.clearImportLink="";
  a.innerHTML='<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 17v3h16v-3"/></svg><span>Import</span>';
  const library=nav.querySelector('[data-view="library"]');if(library)library.insertAdjacentElement("afterend",a);else nav.append(a);
 }
 installImportLink();

 const globalScripts=["/js/supabase.js","/js/prodem-format.js","/js/clear-dem-audio.js","/js/player.js","/js/radio-player.js","/js/metal-logo.js","/js/persistent-navigation.js"];
 const loadedGlobals=new Set(globalScripts.filter(src=>Array.from(document.scripts).some(s=>new URL(s.src||location.href).pathname===src)));
 const pageScripts=new Set();
 const waitLoad=script=>new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;document.body.append(script);});
 async function loadPageScript(node){
  const src=node.getAttribute("src");if(!src)return;
  const url=new URL(src,location.href);
  if(url.origin!==location.origin){
   if(url.href.includes("jszip")&&!window.JSZip){const script=document.createElement("script");script.src=url.href;await waitLoad(script);}return;
  }
  if(globalScripts.includes(url.pathname)){
   if(loadedGlobals.has(url.pathname))return;
   const script=document.createElement("script");script.src=url.href;await waitLoad(script);loadedGlobals.add(url.pathname);return;
  }
  const key=url.href;if(pageScripts.has(key))pageScripts.delete(key);
  const response=await fetch(url.href,{cache:"no-cache"});if(!response.ok)throw new Error("Could not load "+url.pathname);
  let source=await response.text();
  if(node.type==="module"){
   source=source.replace('document.addEventListener("DOMContentLoaded",()=>{','(()=>{');
   source=source.trimEnd();if(source.endsWith("});})();"))source=source.slice(0,-8)+"})();})();";
   const script=document.createElement("script");script.type="module";script.textContent=source;document.body.append(script);pageScripts.add(key);return;
  }
  const prefix=/^document\.addEventListener\(["']DOMContentLoaded["'],\s*(async\s*)?\(\)\s*=>\s*\{/;
  const match=source.match(prefix);
  if(match){source=source.replace(prefix,"("+((match[1]||"").trim())+"()=>{");const close=source.lastIndexOf("});");if(close>=0)source=source.slice(0,close)+"})();"+source.slice(close+3);}
  const script=document.createElement("script");script.textContent=source;document.body.append(script);pageScripts.add(key);
 }
 function syncPageStyles(doc){
  const links=Array.from(doc.querySelectorAll('link[rel="stylesheet"][href]'));
  const nextStyles=new Set(links.map(node=>new URL(node.getAttribute("href"),location.href).href));
  document.querySelectorAll('link[data-clear-page-style]').forEach(node=>{
   if(!nextStyles.has(node.href))node.remove();
  });
  for(const source of links){
   const url=new URL(source.getAttribute("href"),location.href);
   const pageStyle=url.pathname.startsWith("/css/")&&!["/css/style.css","/css/clear-enhancements.css"].includes(url.pathname);
   let target=Array.from(document.querySelectorAll('link[rel="stylesheet"][href]')).find(node=>node.href===url.href);
   if(!target){
    target=source.cloneNode(true);
    target.href=url.href;
    document.head.append(target);
   }
   if(pageStyle)target.dataset.clearPageStyle="true";
  }
 }
 async function transition(target,push=true){
  const url=new URL(target,location.href);if(url.origin!==location.origin)return;
  const response=await fetch(url.href,{headers:{"X-Clear-Navigation":"1"},cache:"no-cache"});if(!response.ok)throw new Error("Page request failed");
  const html=await response.text(),doc=new DOMParser().parseFromString(html,"text/html"),nextShell=doc.querySelector(".app-shell"),currentShell=document.querySelector(".app-shell");
  if(!nextShell||!currentShell){location.assign(url.href);return;}
  syncPageStyles(doc);
  currentShell.replaceWith(nextShell);
  document.querySelectorAll("dialog").forEach(node=>node.remove());
  doc.querySelectorAll("dialog").forEach(node=>document.body.append(node.cloneNode(true)));
  document.title=doc.title||document.title;const radioWasActive=document.body.classList.contains("radio-listening");document.body.className=doc.body.className;if(radioWasActive)document.body.classList.add("radio-listening");
  if(push)history.pushState({clear:true},"",url.pathname+url.search+url.hash);
  const scripts=Array.from(doc.querySelectorAll("script[src]"));
  for(const node of scripts){try{await loadPageScript(node);}catch(error){console.error("Clear page script:",node.src,error);}}
  if(url.hash==="#library"){document.querySelector('[data-view="library"]')?.click();}
  installImportLink();window.dispatchEvent(new CustomEvent("clear:pagechange",{detail:{url:url.href}}));
  window.scrollTo({top:0,behavior:"auto"});
 }
 window.clearNavigate=(url)=>transition(url,true).catch(error=>{console.error("Clear navigation failed",error);location.assign(url);});
 document.addEventListener("click",event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const anchor=event.target.closest("a[href]");if(!anchor||anchor.target&&anchor.target!=="_self"||anchor.hasAttribute("download"))return;
  const url=new URL(anchor.href,location.href);if(url.origin!==location.origin||!url.pathname.endsWith(".html"))return;
  if(/\/auth\.html$/i.test(url.pathname)){event.preventDefault();window.open(url.href,"_blank","noopener");return;}if(/\/(oco-admin|oco-artist-apply)\.html$/i.test(url.pathname))return;
  event.preventDefault();window.clearNavigate(url.href);
 });
 window.addEventListener("popstate",()=>transition(location.href,false).catch(error=>{console.error(error);location.reload();}));
 const back=document.querySelector("#back-button"),forward=document.querySelector("#forward-button");
 back?.addEventListener("click",()=>history.back());forward?.addEventListener("click",()=>history.forward());
})();