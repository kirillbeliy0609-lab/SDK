const CATALOG = {
  artists: [
    {
      id: "sever",
      name: "Северный свет",
      bio: "Спокойная электроника для учёбы и дороги.",
      color: ["#1d4d4a", "#5ee0a0"],
      tracks: [
        { id: "sever-1", title: "Тихий север", file: "tracks/sever-1.wav" },
        { id: "sever-2", title: "Окна во двор", file: "tracks/sever-2.wav" },
        { id: "sever-3", title: "Полярный ветер", file: "tracks/sever-3.wav" },
      ],
    },
    {
      id: "dvor",
      name: "Тихий двор",
      bio: "Медленные мелодии без спешки.",
      color: ["#3a2a55", "#c9a6ff"],
      tracks: [
        { id: "dvor-1", title: "Скамейка у подъезда", file: "tracks/dvor-1.wav" },
        { id: "dvor-2", title: "Фонари", file: "tracks/dvor-2.wav" },
        { id: "dvor-3", title: "После уроков", file: "tracks/dvor-3.wav" },
      ],
    },
    {
      id: "bus",
      name: "Ночной автобус",
      bio: "Быстрый синтвейв для вечерней поездки.",
      color: ["#4a2040", "#ff8ad4"],
      tracks: [
        { id: "bus-1", title: "Последний рейс", file: "tracks/bus-1.wav" },
        { id: "bus-2", title: "Неон на стекле", file: "tracks/bus-2.wav" },
        { id: "bus-3", title: "Конечная", file: "tracks/bus-3.wav" },
      ],
    },
    {
      id: "hrom",
      name: "Школьная волна",
      bio: "Лёгкие учебные биты для переменок.",
      color: ["#243656", "#7aa2ff"],
      tracks: [
        { id: "hrom-1", title: "Первый звонок", file: "tracks/hrom-1.wav" },
        { id: "hrom-2", title: "Контрольная", file: "tracks/hrom-2.wav" },
        { id: "hrom-3", title: "Каникулы близко", file: "tracks/hrom-3.wav" },
      ],
    },
  ],
};

const STORAGE_KEY = "volna-library-v1";
const DB_NAME = "volna-audio";
const DB_STORE = "files";

const state = {
  view: "home",
  query: "",
  current: null,
  queue: [],
  queueIndex: 0,
  liked: [],
  savedArtists: [],
  playlists: [],
  userTracks: [],
  selectedTrackId: null,
  editingPlaylistId: null,
  spotifyPlaylistId: "",
  spotifyPlaylistTracks: [],
  spotifySearchTracks: [],
  spotifyBusy: false,
  spotifyTrackCache: {},
};

const els = {
  view: document.getElementById("view"),
  pageTitle: document.getElementById("pageTitle"),
  pageEyebrow: document.getElementById("pageEyebrow"),
  searchInput: document.getElementById("searchInput"),
  sidebarPlaylists: document.getElementById("sidebarPlaylists"),
  fileInput: document.getElementById("fileInput"),
  audio: document.getElementById("audio"),
  playBtn: document.getElementById("playBtn"),
  prevBtn: document.getElementById("prevBtn"),
  nextBtn: document.getElementById("nextBtn"),
  seek: document.getElementById("seek"),
  volume: document.getElementById("volume"),
  timeNow: document.getElementById("timeNow"),
  timeEnd: document.getElementById("timeEnd"),
  playerTitle: document.getElementById("playerTitle"),
  playerArtist: document.getElementById("playerArtist"),
  playerCover: document.getElementById("playerCover"),
  playlistDialog: document.getElementById("playlistDialog"),
  playlistForm: document.getElementById("playlistForm"),
  playlistName: document.getElementById("playlistName"),
  playlistDialogTitle: document.getElementById("playlistDialogTitle"),
  addDialog: document.getElementById("addDialog"),
  addTrackName: document.getElementById("addTrackName"),
  addPlaylistChoices: document.getElementById("addPlaylistChoices"),
};

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatTime(sec) {
  if (!Number.isFinite(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function artistById(id) {
  return CATALOG.artists.find((artist) => artist.id === id);
}

function catalogTracks() {
  return CATALOG.artists.flatMap((artist) =>
    artist.tracks.map((track) => ({
      ...track,
      artistId: artist.id,
      artist: artist.name,
      color: artist.color,
      source: "catalog",
    }))
  );
}

function rememberSpotifyTracks(tracks) {
  for (const track of tracks || []) {
    if (track?.source === "spotify") state.spotifyTrackCache[track.id] = track;
  }
}

function allTracks() {
  return [
    ...catalogTracks(),
    ...state.userTracks,
    ...spotify.savedTracks,
    ...state.spotifyPlaylistTracks,
    ...state.spotifySearchTracks,
    ...Object.values(state.spotifyTrackCache),
  ];
}

function trackById(id) {
  return allTracks().find((track) => track.id === id);
}

function playlistById(id) {
  return state.playlists.find((playlist) => playlist.id === id);
}

function coverStyle(colors) {
  const [a, b] = colors || ["#345", "#178"];
  return `background: linear-gradient(135deg, ${a}, ${b})`;
}

function trackCoverStyle(track) {
  if (track?.image) return `background-image:url('${track.image}');background-size:cover;background-position:center`;
  return coverStyle(track?.color);
}

function saveLibrary() {
  const payload = {
    liked: state.liked,
    savedArtists: state.savedArtists,
    playlists: state.playlists,
    userTracks: state.userTracks.map(({ blobUrl, ...track }) => track),
    spotifyTrackCache: state.spotifyTrackCache,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function loadLibrary() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    state.liked = raw.liked || [];
    state.savedArtists = raw.savedArtists || [];
    state.playlists = raw.playlists || [];
    state.userTracks = raw.userTracks || [];
    state.spotifyTrackCache = raw.spotifyTrackCache || {};
  } catch {
    state.liked = [];
    state.savedArtists = [];
    state.playlists = [];
    state.userTracks = [];
  }
}

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putFile(id, blob) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, "readwrite");
    tx.objectStore(DB_STORE).put(blob, id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function getFile(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, "readonly");
    const req = tx.objectStore(DB_STORE).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function deleteFile(id) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, "readwrite");
    tx.objectStore(DB_STORE).delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

async function hydrateUserTracks() {
  for (const track of state.userTracks) {
    const blob = await getFile(track.id);
    if (blob) track.blobUrl = URL.createObjectURL(blob);
  }
}

function trackUrl(track) {
  return track.source === "user" ? track.blobUrl : track.file;
}

function renderSidebar() {
  els.sidebarPlaylists.innerHTML = state.playlists
    .map(
      (playlist) =>
        `<button class="side-item" data-open-playlist="${playlist.id}">${escapeHtml(playlist.name)}</button>`
    )
    .join("") || `<div class="muted">Пока нет своих плейлистов</div>`;
}

function trackRow(track, index, options = {}) {
  const liked = state.liked.includes(track.id);
  const playing = state.current?.id === track.id;
  return `
    <div class="track-row ${playing ? "playing" : ""}" data-play="${track.id}" data-queue="${options.queueId || ""}">
      <span class="num">${index + 1}</span>
      <div class="cover small" style="${trackCoverStyle(track)}"></div>
      <div class="meta">
        <strong>${escapeHtml(track.title)}</strong>
        <span>${escapeHtml(track.artist)}${track.source === "spotify" ? " · Spotify" : ""}</span>
      </div>
      <button class="icon-btn" data-like="${track.id}" title="Нравится">${liked ? "♥" : "♡"}</button>
      <button class="icon-btn" data-add="${track.id}" title="В плейлист">＋</button>
      ${track.source === "user" ? `<button class="icon-btn danger" data-delete="${track.id}" title="Удалить">✕</button>` : ""}
    </div>
  `;
}

function artistCard(artist) {
  return `
    <article class="card" data-open-artist="${artist.id}">
      <div class="cover" style="${coverStyle(artist.color)}">${escapeHtml(artist.name.slice(0, 1))}</div>
      <h3>${escapeHtml(artist.name)}</h3>
      <p>${artist.tracks.length} трека · можно добавить целиком</p>
    </article>
  `;
}

function playlistCard(playlist) {
  return `
    <article class="card" data-open-playlist="${playlist.id}">
      <div class="cover" style="${coverStyle(["#234", "#5ee0a0"])}">♪</div>
      <h3>${escapeHtml(playlist.name)}</h3>
      <p>${playlist.trackIds.length} треков</p>
    </article>
  `;
}

function renderHome() {
  const saved = CATALOG.artists.filter((artist) => state.savedArtists.includes(artist.id));
  els.pageEyebrow.textContent = "Своя музыка и учебные артисты";
  els.pageTitle.textContent = "Главная";
  els.view.innerHTML = `
    <section class="panel spotify-note">
      <h2>Синхронизация со Spotify</h2>
      <p class="muted">${
        spotify.accessToken
          ? `Библиотека Spotify уже подключена: ${spotify.playlists.length} плейлистов и ${spotify.savedTracks.length} любимых треков.`
          : "Войдите в свой Spotify, и приложение подтянет ваши плейлисты и любимые треки. Это не скачивание музыки, а вход в ваш аккаунт."
      }</p>
      <div class="hero-actions">
        <button class="primary" data-view="spotify">${spotify.accessToken ? "Открыть библиотеку Spotify" : "Синхронизировать Spotify"}</button>
      </div>
    </section>
    <section class="panel spotify-note">
      <h2>Как добавить треки</h2>
      <ol>
        <li>Нажмите «Добавить свои треки» и выберите аудио или своё видео с телефона.</li>
        <li>Создайте плейлист кнопкой «Новый плейлист».</li>
        <li>У трека нажмите ＋ и выберите этот плейлист. Так можно добавить и учебный трек, и трек из Spotify.</li>
      </ol>
    </section>
    <section class="panel spotify-note">
      <h2>Приложение на iPhone</h2>
      <p class="muted">Откройте ссылку в Safari, нажмите «Поделиться» и выберите «На экран „Домой“». Иконка «Волна» появится рядом с другими приложениями.</p>
    </section>
    <h2>Артисты</h2>
    <div class="grid">${CATALOG.artists.map(artistCard).join("")}</div>
    <h2 style="margin-top:24px">Мои плейлисты</h2>
    <div class="grid">${state.playlists.map(playlistCard).join("") || `<div class="empty">Создайте первый плейлист кнопкой «Новый плейлист».</div>`}</div>
    <h2 style="margin-top:24px">Сохранённые артисты</h2>
    <div class="grid">${saved.map(artistCard).join("") || `<div class="empty">Откройте артиста и нажмите «Добавить плейлист артиста».</div>`}</div>
  `;
}

function renderSearch() {
  const q = state.query.trim().toLowerCase();
  els.pageEyebrow.textContent = "Найти трек или артиста";
  els.pageTitle.textContent = "Поиск";
  if (!q) {
    els.view.innerHTML = `<div class="empty">Введите название трека, артиста или плейлиста.</div>`;
    return;
  }
  const tracks = [...catalogTracks(), ...state.userTracks, ...state.spotifySearchTracks].filter(
    (track) =>
      track.source === "spotify" ||
      track.title.toLowerCase().includes(q) ||
      track.artist.toLowerCase().includes(q)
  );
  const artists = CATALOG.artists.filter((artist) => artist.name.toLowerCase().includes(q));
  const playlists = state.playlists.filter((playlist) => playlist.name.toLowerCase().includes(q));
  els.view.innerHTML = `
    <h2>Артисты</h2>
    <div class="grid">${artists.map(artistCard).join("") || `<div class="empty">Ничего нет</div>`}</div>
    <h2 style="margin-top:24px">Плейлисты</h2>
    <div class="grid">${playlists.map(playlistCard).join("") || `<div class="empty">Ничего нет</div>`}</div>
    <h2 style="margin-top:24px">Треки</h2>
    <div class="panel">${tracks.map((track, i) => trackRow(track, i, { queueId: "search" })).join("") || `<div class="empty">Ничего нет</div>`}</div>
  `;
}

function renderLibrary() {
  const likedTracks = state.liked.map(trackById).filter(Boolean);
  els.pageEyebrow.textContent = "Всё, что вы сохранили";
  els.pageTitle.textContent = "Моя медиатека";
  els.view.innerHTML = `
    <div class="chips">
      <button class="chip" data-open-playlist="liked">Любимые · ${likedTracks.length}</button>
      <button class="chip" data-view="uploads">Мои треки · ${state.userTracks.length}</button>
      <button class="chip" data-view="spotify">${spotify.accessToken ? `Spotify · ${spotify.playlists.length}` : "Синхронизировать Spotify"}</button>
    </div>
    ${
      spotify.accessToken
        ? `<h2 style="margin-top:20px">Плейлисты Spotify</h2>
           <div class="grid">${
             spotify.playlists
               .map(
                 (playlist) => `
               <article class="card" data-open-spotify-playlist="${playlist.id}">
                 <div class="cover" style="${playlist.image ? `background-image:url('${playlist.image}');background-size:cover` : coverStyle(["#12352a", "#1db954"])}"></div>
                 <h3>${escapeHtml(playlist.name)}</h3>
                 <p>${playlist.tracksTotal} треков · Spotify</p>
               </article>`
               )
               .join("") || `<div class="empty">В Spotify пока нет плейлистов</div>`
           }</div>`
        : ""
    }
    <h2 style="margin-top:20px">Плейлисты</h2>
    <div class="grid">${state.playlists.map(playlistCard).join("") || `<div class="empty">Плейлистов пока нет</div>`}</div>
    <h2 style="margin-top:24px">Артисты</h2>
    <div class="grid">${
      CATALOG.artists.filter((a) => state.savedArtists.includes(a.id)).map(artistCard).join("") ||
      `<div class="empty">Сохранённых артистов пока нет</div>`
    }</div>
  `;
}

function renderUploads() {
  els.pageEyebrow.textContent = "Файлы, которые вы загрузили сами";
  els.pageTitle.textContent = "Мои треки";
  els.view.innerHTML = `
    <div class="hero-actions" style="margin-bottom:16px">
      <button class="primary" id="uploadAgain">Загрузить аудио или видео</button>
    </div>
    <div class="panel">
      ${
        state.userTracks.map((track, i) => trackRow(track, i, { queueId: "uploads" })).join("") ||
        `<div class="empty">Загрузите своё аудио или видео с телефона. Подойдут только записи, которые вы сделали сами.</div>`
      }
    </div>
  `;
}

function renderArtist(id) {
  const artist = artistById(id);
  if (!artist) return renderHome();
  const saved = state.savedArtists.includes(artist.id);
  const tracks = artist.tracks.map((track) => trackById(track.id));
  els.pageEyebrow.textContent = "Артист";
  els.pageTitle.textContent = artist.name;
  els.view.innerHTML = `
    <section class="hero">
      <div class="cover hero-cover" style="${coverStyle(artist.color)}">${escapeHtml(artist.name.slice(0, 1))}</div>
      <div>
        <p class="muted">Плейлист артиста</p>
        <h2>${escapeHtml(artist.name)}</h2>
        <p>${escapeHtml(artist.bio)}</p>
        <div class="hero-actions">
          <button class="primary" data-play-artist="${artist.id}">Слушать всё</button>
          <button class="ghost" data-save-artist="${artist.id}">${saved ? "Убрать из медиатеки" : "Добавить плейлист артиста"}</button>
        </div>
      </div>
    </section>
    <div class="panel">${tracks.map((track, i) => trackRow(track, i, { queueId: artist.id })).join("")}</div>
  `;
}

function renderPlaylist(id) {
  const liked = id === "liked";
  const playlist = liked
    ? { id: "liked", name: "Любимые треки", trackIds: state.liked }
    : playlistById(id);
  if (!playlist) return renderLibrary();
  const tracks = playlist.trackIds.map(trackById).filter(Boolean);
  els.pageEyebrow.textContent = liked ? "Медиатека" : "Мой плейлист";
  els.pageTitle.textContent = playlist.name;
  els.view.innerHTML = `
    <section class="hero">
      <div class="cover hero-cover" style="${coverStyle(["#234", "#5ee0a0"])}">♪</div>
      <div>
        <p class="muted">${tracks.length} треков</p>
        <h2>${escapeHtml(playlist.name)}</h2>
        <div class="hero-actions">
          <button class="primary" data-play-playlist="${playlist.id}">Слушать</button>
          ${
            liked
              ? ""
              : `<button class="ghost" data-rename="${playlist.id}">Переименовать</button>
                 <button class="ghost" data-remove-playlist="${playlist.id}">Удалить</button>`
          }
        </div>
      </div>
    </section>
    <div class="panel">
      ${tracks.map((track, i) => trackRow(track, i, { queueId: playlist.id })).join("") || `<div class="empty">Добавьте треки кнопкой ＋</div>`}
    </div>
  `;
}

function renderSpotify() {
  els.pageEyebrow.textContent = "Официальный вход в ваш аккаунт";
  els.pageTitle.textContent = "Spotify";
  if (!spotify.accessToken) {
    els.view.innerHTML = `
      <section class="panel spotify-note">
        <h2>Синхронизировать библиотеку Spotify</h2>
        <p class="muted">После входа здесь появятся ваши плейлисты и любимые треки из Spotify. Свои файлы с телефона при этом никуда не денутся.</p>
        <ol>
          <li>Откройте <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">developer.spotify.com/dashboard</a> и создайте приложение. Это бесплатно.</li>
          <li>В настройках приложения в поле Redirect URIs вставьте эту ссылку:<br /><code>${escapeHtml(spotifyRedirectUri())}</code></li>
          <li>Скопируйте Client ID и вставьте его в поле ниже.</li>
          <li>Нажмите «Войти в Spotify» и разрешите доступ.</li>
        </ol>
        <p class="muted">Плейлисты можно смотреть на обычном аккаунте. Чтобы треки играли внутри приложения, нужен Spotify Premium.</p>
        <div class="spotify-form">
          <input id="spotifyClientId" type="text" placeholder="Client ID" value="${escapeHtml(spotify.clientId || "b943574d83d74cd39fb861209f4b63ae")}" />
          <button class="primary" id="spotifyLoginBtn">Войти в Spotify</button>
        </div>
        ${spotify.error ? `<p class="muted">${escapeHtml(spotify.error)}</p>` : ""}
      </section>
    `;
    return;
  }
  els.view.innerHTML = `
    <section class="hero">
      <div>
        <p class="muted">Вы вошли как ${escapeHtml(spotify.profile?.display_name || "слушатель Spotify")}</p>
        <h2>Ваша библиотека Spotify</h2>
        <p class="attr">Музыка предоставлена Spotify. <a href="https://open.spotify.com" target="_blank" rel="noreferrer">Открыть Spotify</a></p>
        <div class="hero-actions">
          <button class="ghost" id="spotifyLogoutBtn">Выйти</button>
        </div>
        ${spotify.profile?.product !== "premium" ? `<p class="muted">На бесплатном аккаунте можно смотреть библиотеку. Играть треки внутри приложения можно с Premium.</p>` : ""}
        ${spotify.error ? `<p class="muted">${escapeHtml(spotify.error)}</p>` : ""}
      </div>
    </section>
    <h2>Любимые треки</h2>
    <div class="panel">${spotify.savedTracks.map((track, i) => trackRow(track, i, { queueId: "spotify-saved" })).join("") || `<div class="empty">В любимых пока пусто</div>`}</div>
    <h2 style="margin-top:24px">Плейлисты Spotify</h2>
    <div class="grid">
      ${
        spotify.playlists
          .map(
            (playlist) => `
          <article class="card" data-open-spotify-playlist="${playlist.id}">
            <div class="cover" style="${playlist.image ? `background-image:url('${playlist.image}');background-size:cover` : coverStyle(["#12352a", "#1db954"])}"></div>
            <h3>${escapeHtml(playlist.name)}</h3>
            <p>${playlist.tracksTotal} треков · ${escapeHtml(playlist.owner)}</p>
          </article>`
          )
          .join("") || `<div class="empty">Плейлистов Spotify пока нет</div>`
      }
    </div>
  `;
}

async function renderSpotifyPlaylist(id) {
  const playlist = spotify.playlists.find((item) => item.id === id);
  els.pageEyebrow.textContent = "Плейлист Spotify";
  els.pageTitle.textContent = playlist?.name || "Spotify";
  els.view.innerHTML = `<div class="empty">Загружаю треки…</div>`;
  try {
    if (state.spotifyPlaylistId !== id) {
      state.spotifyPlaylistTracks = await loadSpotifyPlaylistTracks(id);
      rememberSpotifyTracks(state.spotifyPlaylistTracks);
      state.spotifyPlaylistId = id;
    }
    els.view.innerHTML = `
      <section class="hero">
        <div class="cover hero-cover" style="${playlist?.image ? `background-image:url('${playlist.image}');background-size:cover` : coverStyle(["#12352a", "#1db954"])}"></div>
        <div>
          <p class="muted">${state.spotifyPlaylistTracks.length} треков</p>
          <h2>${escapeHtml(playlist?.name || "Плейлист")}</h2>
          <p class="attr">Музыка предоставлена Spotify. ${playlist?.externalUrl ? `<a href="${escapeHtml(playlist.externalUrl)}" target="_blank" rel="noreferrer">Открыть в Spotify</a>` : ""}</p>
          <div class="hero-actions">
            <button class="primary" data-play-spotify-playlist="${id}">Слушать</button>
          </div>
        </div>
      </section>
      <div class="panel">${state.spotifyPlaylistTracks.map((track, i) => trackRow(track, i, { queueId: `spotify-playlist:${id}` })).join("") || `<div class="empty">В плейлисте нет доступных треков</div>`}</div>
    `;
  } catch (error) {
    els.view.innerHTML = `
      <div class="empty">${escapeHtml(error.message)}</div>
      ${playlist?.externalUrl ? `<p class="attr"><a href="${escapeHtml(playlist.externalUrl)}" target="_blank" rel="noreferrer">Открыть плейлист в Spotify</a></p>` : ""}
    `;
  }
}

function render() {
  renderSidebar();
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle(
      "active",
      btn.dataset.view === state.view ||
        (state.view === "uploads" && btn.dataset.view === "library") ||
        (state.view.startsWith("spotify") && btn.dataset.view === "spotify")
    );
  });
  if (state.view === "home") renderHome();
  else if (state.view === "search") renderSearch();
  else if (state.view === "library") renderLibrary();
  else if (state.view === "uploads") renderUploads();
  else if (state.view === "spotify") renderSpotify();
  else if (state.view.startsWith("artist:")) renderArtist(state.view.slice(7));
  else if (state.view.startsWith("playlist:")) renderPlaylist(state.view.slice(9));
  else if (state.view.startsWith("spotify-playlist:")) renderSpotifyPlaylist(state.view.slice(17));
}

function queueFrom(queueId) {
  if (queueId === "search") {
    const q = state.query.trim().toLowerCase();
    return allTracks().filter(
      (track) => track.title.toLowerCase().includes(q) || track.artist.toLowerCase().includes(q)
    );
  }
  if (queueId === "uploads") return state.userTracks;
  if (queueId === "spotify-saved") return spotify.savedTracks;
  if (queueId === "spotify-search") return state.spotifySearchTracks;
  if (queueId?.startsWith("spotify-playlist:")) return state.spotifyPlaylistTracks;
  if (queueId === "liked") return state.liked.map(trackById).filter(Boolean);
  const artist = artistById(queueId);
  if (artist) return artist.tracks.map((track) => trackById(track.id));
  const playlist = playlistById(queueId);
  if (playlist) return playlist.trackIds.map(trackById).filter(Boolean);
  return allTracks();
}

async function playTrack(track, queue = null) {
  if (!track) return;
  if (queue) {
    state.queue = queue;
    state.queueIndex = Math.max(0, queue.findIndex((item) => item.id === track.id));
  }
  state.current = track;
  els.playerTitle.textContent = track.title;
  els.playerArtist.textContent = track.artist;
  els.playerCover.setAttribute("style", trackCoverStyle(track));

  if (track.source === "spotify") {
    els.audio.pause();
    rememberSpotifyTracks([track, ...(state.queue || [])]);
    if (spotify.profile?.product !== "premium") {
      if (track.externalUrl) window.open(track.externalUrl, "_blank", "noopener");
      else alert("На бесплатном аккаунте трек открывается в Spotify. Для прослушивания внутри приложения нужен Premium.");
      render();
      return;
    }
    try {
      await playSpotifyQueue(state.queue.filter((item) => item.source === "spotify"), track);
      els.playBtn.textContent = "❚❚";
    } catch (error) {
      alert(error.message);
    }
    render();
    return;
  }

  if (spotify.player) await spotify.player.pause();
  if (track.source === "user" && !track.blobUrl) {
    const blob = await getFile(track.id);
    if (!blob) return;
    track.blobUrl = URL.createObjectURL(blob);
  }
  const url = trackUrl(track);
  if (!url) return;
  els.audio.src = url;
  await els.audio.play();
  els.playBtn.textContent = "❚❚";
  render();
}

function playNext(step = 1) {
  if (!state.queue.length) return;
  state.queueIndex = (state.queueIndex + step + state.queue.length) % state.queue.length;
  playTrack(state.queue[state.queueIndex], state.queue);
}

function openPlaylistDialog(playlistId = null) {
  state.editingPlaylistId = playlistId;
  els.playlistDialogTitle.textContent = playlistId ? "Переименовать плейлист" : "Новый плейлист";
  els.playlistName.value = playlistId ? playlistById(playlistId).name : "";
  els.playlistDialog.showModal();
}

function openAddDialog(trackId) {
  const track = trackById(trackId);
  if (!track) return;
  state.selectedTrackId = trackId;
  els.addTrackName.textContent = `${track.title} — ${track.artist}`;
  els.addPlaylistChoices.innerHTML =
    state.playlists
      .map((playlist) => `<button class="ghost" data-put="${playlist.id}">${escapeHtml(playlist.name)}</button>`)
      .join("") || `<div class="empty">Сначала создайте плейлист.</div>`;
  els.addDialog.showModal();
}

document.getElementById("addCreatePlaylistBtn").addEventListener("click", () => {
  els.addDialog.close();
  openPlaylistDialog();
});

function isAllowedMedia(file) {
  return (
    file.type.startsWith("audio/") ||
    file.type.startsWith("video/") ||
    /\.(mp3|wav|ogg|m4a|flac|mp4|mov|webm|mkv|3gp)$/i.test(file.name)
  );
}

function audioBufferToWav(buffer) {
  const channels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const samples = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataSize = samples * blockAlign;
  const wav = new ArrayBuffer(44 + dataSize);
  const view = new DataView(wav);
  const writeString = (offset, text) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < samples; i += 1) {
    for (let ch = 0; ch < channels; ch += 1) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([wav], { type: "audio/wav" });
}

async function extractOwnAudio(file) {
  const isVideo = file.type.startsWith("video/") || /\.(mp4|mov|webm|mkv|3gp)$/i.test(file.name);
  if (!isVideo && file.type.startsWith("audio/")) return file;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData((await file.arrayBuffer()).slice(0));
    return audioBufferToWav(decoded);
  } catch {
    return file;
  } finally {
    await ctx.close();
  }
}

async function handleFiles(fileList) {
  const files = [...fileList].filter(isAllowedMedia);
  for (const file of files) {
    const stored = await extractOwnAudio(file);
    const id = uid("user");
    await putFile(id, stored);
    const title = file.name.replace(/\.[^.]+$/, "");
    const fromVideo = file.type.startsWith("video/") || /\.(mp4|mov|webm|mkv|3gp)$/i.test(file.name);
    state.userTracks.push({
      id,
      title,
      artist: fromVideo ? "Моя запись с видео" : "Мой трек",
      source: "user",
      color: ["#3a2d16", "#f0c36a"],
      blobUrl: URL.createObjectURL(stored),
    });
  }
  saveLibrary();
  state.view = "uploads";
  render();
}

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.view = btn.dataset.view;
    render();
  });
});

document.getElementById("createPlaylistBtn").addEventListener("click", () => openPlaylistDialog());
document.getElementById("createPlaylistTopBtn").addEventListener("click", () => openPlaylistDialog());

els.searchInput.addEventListener("input", async () => {
  state.query = els.searchInput.value;
  state.view = "search";
  render();
  if (spotify.accessToken && state.query.trim()) {
    try {
      state.spotifySearchTracks = await searchSpotify(state.query.trim());
      rememberSpotifyTracks(state.spotifySearchTracks);
      if (state.view === "search") render();
    } catch {
      state.spotifySearchTracks = [];
    }
  } else {
    state.spotifySearchTracks = [];
  }
});

els.fileInput.addEventListener("change", () => {
  handleFiles(els.fileInput.files);
  els.fileInput.value = "";
});

els.view.addEventListener("click", async (event) => {
  const target = event.target.closest("button, .card, .track-row, #uploadAgain");
  if (!target) return;

  if (target.id === "uploadAgain") {
    els.fileInput.click();
    return;
  }
  if (target.dataset.openArtist) {
    state.view = `artist:${target.dataset.openArtist}`;
    render();
    return;
  }
  if (target.dataset.openPlaylist) {
    state.view = `playlist:${target.dataset.openPlaylist}`;
    render();
    return;
  }
  if (target.id === "spotifyLoginBtn") {
    const clientId = document.getElementById("spotifyClientId")?.value || "";
    try {
      await startSpotifyLogin(clientId);
    } catch (error) {
      spotify.error = error.message;
      render();
    }
    return;
  }
  if (target.id === "spotifyLogoutBtn") {
    clearSpotifySession();
    state.view = "spotify";
    render();
    return;
  }
  if (target.dataset.openSpotifyPlaylist) {
    state.view = `spotify-playlist:${target.dataset.openSpotifyPlaylist}`;
    render();
    return;
  }
  if (target.dataset.playSpotifyPlaylist) {
    const queue = state.spotifyPlaylistTracks;
    if (queue[0]) playTrack(queue[0], queue);
    return;
  }
  if (target.dataset.view) {
    state.view = target.dataset.view;
    render();
    return;
  }
  if (target.dataset.like) {
    const id = target.dataset.like;
    state.liked = state.liked.includes(id) ? state.liked.filter((item) => item !== id) : [...state.liked, id];
    saveLibrary();
    render();
    return;
  }
  if (target.dataset.add) {
    openAddDialog(target.dataset.add);
    return;
  }
  if (target.dataset.delete) {
    const id = target.dataset.delete;
    state.userTracks = state.userTracks.filter((track) => track.id !== id);
    state.liked = state.liked.filter((item) => item !== id);
    state.playlists.forEach((playlist) => {
      playlist.trackIds = playlist.trackIds.filter((item) => item !== id);
    });
    await deleteFile(id);
    saveLibrary();
    render();
    return;
  }
  if (target.dataset.playArtist) {
    const artist = artistById(target.dataset.playArtist);
    const queue = artist.tracks.map((track) => trackById(track.id));
    playTrack(queue[0], queue);
    return;
  }
  if (target.dataset.saveArtist) {
    const id = target.dataset.saveArtist;
    state.savedArtists = state.savedArtists.includes(id)
      ? state.savedArtists.filter((item) => item !== id)
      : [...state.savedArtists, id];
    saveLibrary();
    render();
    return;
  }
  if (target.dataset.playPlaylist) {
    const queue = queueFrom(target.dataset.playPlaylist);
    if (queue[0]) playTrack(queue[0], queue);
    return;
  }
  if (target.dataset.rename) {
    openPlaylistDialog(target.dataset.rename);
    return;
  }
  if (target.dataset.removePlaylist) {
    state.playlists = state.playlists.filter((playlist) => playlist.id !== target.dataset.removePlaylist);
    saveLibrary();
    state.view = "library";
    render();
    return;
  }
  if (target.dataset.play) {
    const track = trackById(target.dataset.play);
    const queue = queueFrom(target.dataset.queue);
    playTrack(track, queue.length ? queue : [track]);
  }
});

els.sidebarPlaylists.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-open-playlist]");
  if (!btn) return;
  state.view = `playlist:${btn.dataset.openPlaylist}`;
  render();
});

els.playlistForm.addEventListener("submit", (event) => {
  if (event.submitter?.value === "cancel") return;
  const name = els.playlistName.value.trim();
  if (!name) return;
  if (state.editingPlaylistId) {
    playlistById(state.editingPlaylistId).name = name;
  } else {
    const playlist = { id: uid("pl"), name, trackIds: [] };
    state.playlists.unshift(playlist);
    state.view = `playlist:${playlist.id}`;
  }
  saveLibrary();
  render();
});

els.addPlaylistChoices.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-put]");
  if (!btn || !state.selectedTrackId) return;
  const playlist = playlistById(btn.dataset.put);
  if (playlist && !playlist.trackIds.includes(state.selectedTrackId)) {
    const track = trackById(state.selectedTrackId);
    if (track?.source === "spotify") rememberSpotifyTracks([track]);
    playlist.trackIds.push(state.selectedTrackId);
    saveLibrary();
  }
  els.addDialog.close();
  render();
});

els.playBtn.addEventListener("click", async () => {
  if (!state.current) {
    const first = catalogTracks()[0];
    playTrack(first, catalogTracks());
    return;
  }
  if (state.current.source === "spotify" && spotify.player) {
    await spotify.player.togglePlay();
    return;
  }
  if (els.audio.paused) {
    els.audio.play();
    els.playBtn.textContent = "❚❚";
  } else {
    els.audio.pause();
    els.playBtn.textContent = "▶";
  }
});
els.prevBtn.addEventListener("click", () => {
  if (state.current?.source === "spotify" && spotify.player) spotify.player.previousTrack();
  else playNext(-1);
});
els.nextBtn.addEventListener("click", () => {
  if (state.current?.source === "spotify" && spotify.player) spotify.player.nextTrack();
  else playNext(1);
});
els.volume.addEventListener("input", () => {
  els.audio.volume = Number(els.volume.value);
  if (spotify.player) spotify.player.setVolume(Number(els.volume.value));
});
els.seek.addEventListener("input", () => {
  if (state.current?.source === "spotify" && spotify.player && state.current.durationMs) {
    spotify.player.seek((Number(els.seek.value) / 1000) * state.current.durationMs);
    return;
  }
  if (!els.audio.duration) return;
  els.audio.currentTime = (Number(els.seek.value) / 1000) * els.audio.duration;
});
els.audio.addEventListener("timeupdate", () => {
  if (state.current?.source === "spotify") return;
  els.timeNow.textContent = formatTime(els.audio.currentTime);
  els.timeEnd.textContent = formatTime(els.audio.duration);
  if (els.audio.duration) els.seek.value = String((els.audio.currentTime / els.audio.duration) * 1000);
});
els.audio.addEventListener("ended", () => playNext(1));

function onSpotifyPlayerState(event) {
  if (event.type === "error") {
    render();
    return;
  }
  if (event.type !== "playback" || !event.playback) return;
  const playback = event.playback;
  const current = playback.track_window?.current_track;
  if (!current) return;
  const mapped = {
    id: `sp-${current.id}`,
    title: current.name,
    artist: (current.artists || []).map((artist) => artist.name).join(", "),
    image: safeSpotifyImage(current.album?.images?.[0]?.url || ""),
    durationMs: playback.duration,
    source: "spotify",
    color: ["#12352a", "#1db954"],
  };
  state.current = { ...state.current, ...mapped };
  els.playerTitle.textContent = mapped.title;
  els.playerArtist.textContent = mapped.artist;
  els.playerCover.setAttribute("style", trackCoverStyle(mapped));
  els.playBtn.textContent = playback.paused ? "▶" : "❚❚";
  els.timeNow.textContent = formatTime(playback.position / 1000);
  els.timeEnd.textContent = formatTime(playback.duration / 1000);
  if (playback.duration) els.seek.value = String((playback.position / playback.duration) * 1000);
}

async function init() {
  loadLibrary();
  await hydrateUserTracks();
  els.audio.volume = Number(els.volume.value);
  const iosHint = document.getElementById("iosHint");
  const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const standalone = window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
  if (iosHint && isIos && !standalone) iosHint.hidden = false;
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  try {
    await restoreSpotifySession(onSpotifyPlayerState);
    rememberSpotifyTracks(spotify.savedTracks);
    if (spotify.accessToken) state.view = "spotify";
  } catch (error) {
    spotify.error = error.message;
  }
  render();
}

init();
