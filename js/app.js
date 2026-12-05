document.addEventListener("DOMContentLoaded", () => {
  const $ = (selector) => document.querySelector(selector);
  const views = { home: $("#home-view"), library: $("#library-view"), playlist: $("#playlist-view") };
  const playlistModal = $("#playlist-modal");
  let playlists = [];
  let activePlaylistId = null;

  function showView(name) {
    Object.entries(views).forEach(([key, element]) => element.classList.toggle("active-view", key === name));
    document.querySelectorAll("[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === name));
    window.scrollTo({top:0,behavior:"smooth"});
  }

  document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
  $("#new-playlist-button").addEventListener("click", () => openPlaylistModal());
  $("#new-playlist-shortcut").addEventListener("click", () => openPlaylistModal());
  $("#empty-create-playlist").addEventListener("click", () => openPlaylistModal());
  $("#edit-playlist-button").addEventListener("click", () => {
    const playlist = playlists.find(item => item.id === activePlaylistId);
    if (playlist) openPlaylistModal(playlist);
  });

  function openPlaylistModal(playlist = null) {
    $("#modal-title").textContent = playlist ? "Edit playlist" : "Create a playlist";
    $("#playlist-name").value = playlist?.name || "";
    $("#playlist-desc").value = playlist?.description || "";
    $("#save-playlist").textContent = playlist ? "Save changes ↗" : "Create playlist ↗";
    playlistModal.dataset.editing = playlist?.id || "";
    playlistModal.showModal();
  }

  $("#playlist-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = $("#playlist-name").value.trim();
    if (!name) return;
    const description = $("#playlist-desc").value.trim();
    const editingId = playlistModal.dataset.editing;
    if (editingId) {
      playlists = playlists.map(item => item.id === editingId ? {...item,name,description} : item);
    } else {
      const item = {id: crypto.randomUUID(),name,description,createdAt:Date.now()};
      playlists.unshift(item);
      activePlaylistId = item.id;
    }
    playlistModal.close();
    renderPlaylists();
    if (!editingId) openPlaylist(activePlaylistId);
    else if (activePlaylistId) openPlaylist(activePlaylistId);
  });

  function renderPlaylists() {
    const sidebar = $("#sidebar-playlists");
    const grid = $("#library-grid");
    if (!playlists.length) {
      sidebar.innerHTML = '<div class="sidebar-empty">Your playlists will live here.</div>';
      grid.innerHTML = '<div class="catalogue-empty"><span class="empty-symbol">♫</span><strong>Your collection starts here.</strong><p>Create a playlist and make this space yours.</p><button class="text-action" id="empty-create-playlist">Create your first playlist ↗</button></div>';
      $("#empty-create-playlist").addEventListener("click", () => openPlaylistModal());
      return;
    }
    sidebar.innerHTML = playlists.map(item => '<button class="nav-link playlist-nav" data-playlist="'+item.id+'"><span class="nav-icon">♫</span>'+escapeHTML(item.name)+'</button>').join("");
    grid.innerHTML = playlists.map(item => '<button class="playlist-tile" data-playlist="'+item.id+'"><span class="tile-cover">♫</span><strong>'+escapeHTML(item.name)+'</strong><small>Playlist · 0 songs</small></button>').join("");
    document.querySelectorAll("[data-playlist]").forEach(button => button.addEventListener("click", () => openPlaylist(button.dataset.playlist)));
  }

  function openPlaylist(id) {
    const playlist = playlists.find(item => item.id === id);
    if (!playlist) return;
    activePlaylistId = id;
    $("#playlist-title").textContent = playlist.name;
    $("#playlist-description").textContent = playlist.description || "Your own collection of Hrmnx music.";
    $("#playlist-meta").textContent = "0 songs";
    showView("playlist");
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  }

  async function loadAccount() {
    if (!window.clearSupabase) return;
    const {data:{session},error} = await clearSupabase.auth.getSession();
    if (error) console.warn("Clear auth session:", error.message);
    if (!session) return;
    const {data:profile} = await clearSupabase.from("profiles").select("display_name,username,avatar_url").eq("id",session.user.id).maybeSingle();
    const label = profile?.display_name || profile?.username || session.user.email?.split("@")[0] || "Account";
    $("#login-link").hidden = true;
    $("#account-button").hidden = false;
    $("#account-button").textContent = label.slice(0,1).toUpperCase();
    $("#account-label").textContent = label;
  }

  $("#account-button").addEventListener("click", () => {
    const menu = $("#account-menu");
    menu.hidden = !menu.hidden;
  });
  $("#logout-button").addEventListener("click", async () => {
    if (window.clearSupabase) await clearSupabase.auth.signOut();
    location.reload();
  });

  renderPlaylists();
  loadAccount();
  if (window.clearSupabase) clearSupabase.auth.onAuthStateChange(() => loadAccount());
});