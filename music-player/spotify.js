const SPOTIFY_STORE = "volna-spotify-v1";
const SPOTIFY_SCOPES = [
  "streaming",
  "user-read-email",
  "user-read-private",
  "user-read-playback-state",
  "user-modify-playback-state",
  "user-library-read",
  "playlist-read-private",
  "playlist-read-collaborative",
].join(" ");

const spotify = {
  clientId: "",
  accessToken: "",
  refreshToken: "",
  expiresAt: 0,
  profile: null,
  playlists: [],
  savedTracks: [],
  player: null,
  deviceId: "",
  ready: false,
  error: "",
};

function spotifyRedirectUri() {
  return `${location.origin}/callback.html`;
}

function loadSpotifySession() {
  try {
    const raw = JSON.parse(localStorage.getItem(SPOTIFY_STORE) || "{}");
    spotify.clientId = raw.clientId || "";
    spotify.accessToken = raw.accessToken || "";
    spotify.refreshToken = raw.refreshToken || "";
    spotify.expiresAt = raw.expiresAt || 0;
  } catch {
    spotify.accessToken = "";
  }
}

function saveSpotifySession() {
  localStorage.setItem(
    SPOTIFY_STORE,
    JSON.stringify({
      clientId: spotify.clientId,
      accessToken: spotify.accessToken,
      refreshToken: spotify.refreshToken,
      expiresAt: spotify.expiresAt,
    })
  );
}

function clearSpotifySession() {
  spotify.accessToken = "";
  spotify.refreshToken = "";
  spotify.expiresAt = 0;
  spotify.profile = null;
  spotify.playlists = [];
  spotify.savedTracks = [];
  spotify.ready = false;
  spotify.deviceId = "";
  if (spotify.player) {
    spotify.player.disconnect();
    spotify.player = null;
  }
  localStorage.removeItem(SPOTIFY_STORE);
  if (spotify.clientId) {
    localStorage.setItem(SPOTIFY_STORE, JSON.stringify({ clientId: spotify.clientId }));
  }
}

function randomString(length) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values, (value) => chars[value % chars.length]).join("");
}

async function sha256(text) {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
}

function base64Url(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

function safeSpotifyImage(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return "";
    if (!/(^|\.)scdn\.co$|(^|\.)spotifycdn\.com$/.test(parsed.hostname)) return "";
    return parsed.href;
  } catch {
    return "";
  }
}

async function startSpotifyLogin(clientId) {
  spotify.clientId = clientId.trim();
  if (!spotify.clientId) throw new Error("Нужен Client ID");
  const verifier = randomString(64);
  const challenge = base64Url(await sha256(verifier));
  const state = randomString(24);
  sessionStorage.setItem("spotify-verifier", verifier);
  sessionStorage.setItem("spotify-state", state);
  saveSpotifySession();
  const params = new URLSearchParams({
    client_id: spotify.clientId,
    response_type: "code",
    redirect_uri: spotifyRedirectUri(),
    state,
    scope: SPOTIFY_SCOPES,
    code_challenge_method: "S256",
    code_challenge: challenge,
  });
  location.href = `https://accounts.spotify.com/authorize?${params}`;
}

async function exchangeSpotifyCode(code) {
  const verifier = sessionStorage.getItem("spotify-verifier");
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: spotifyRedirectUri(),
    client_id: spotify.clientId,
    code_verifier: verifier || "",
  });
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || "Не удалось войти в Spotify");
  spotify.accessToken = data.access_token;
  spotify.refreshToken = data.refresh_token || spotify.refreshToken;
  spotify.expiresAt = Date.now() + (data.expires_in - 60) * 1000;
  saveSpotifySession();
}

async function refreshSpotifyToken() {
  if (!spotify.refreshToken || !spotify.clientId) return false;
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: spotify.refreshToken,
    client_id: spotify.clientId,
  });
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await response.json();
  if (!response.ok) return false;
  spotify.accessToken = data.access_token;
  if (data.refresh_token) spotify.refreshToken = data.refresh_token;
  spotify.expiresAt = Date.now() + (data.expires_in - 60) * 1000;
  saveSpotifySession();
  return true;
}

async function spotifyToken() {
  if (spotify.accessToken && Date.now() < spotify.expiresAt) return spotify.accessToken;
  if (await refreshSpotifyToken()) return spotify.accessToken;
  return "";
}

async function spotifyApi(path, options = {}) {
  const token = await spotifyToken();
  if (!token) throw new Error("Сначала войдите в Spotify");
  const response = await fetch(`https://api.spotify.com/v1${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || "Ошибка Spotify API");
  return data;
}

function mapSpotifyTrack(item) {
  const track = item?.item || item?.track || item;
  if (!track || track.is_local || track.type === "episode" || !track.id) return null;
  return {
    id: `sp-${track.id}`,
    spotifyId: track.id,
    uri: track.uri,
    title: track.name,
    artist: (track.artists || []).map((artist) => artist.name).join(", "),
    image: safeSpotifyImage(track.album?.images?.[0]?.url || ""),
    externalUrl: track.external_urls?.spotify || "",
    durationMs: track.duration_ms || 0,
    source: "spotify",
    color: ["#12352a", "#1db954"],
  };
}

async function loadSpotifyLibrary() {
  spotify.profile = await spotifyApi("/me");
  const playlists = { items: await loadSpotifyPages("/me/playlists?limit=50") };
  spotify.playlists = (playlists.items || []).filter(Boolean).map((playlist) => ({
    id: playlist.id,
    name: playlist.name,
    image: safeSpotifyImage(playlist.images?.[0]?.url || ""),
    tracksTotal: playlist.items?.total ?? playlist.tracks?.total ?? 0,
    externalUrl: playlist.external_urls?.spotify || "",
    owner: playlist.owner?.display_name || "Spotify",
  }));
  const saved = await loadSpotifyPages("/me/tracks?limit=50");
  spotify.savedTracks = saved.map(mapSpotifyTrack).filter(Boolean);
}

async function loadSpotifyPages(firstPath) {
  const items = [];
  let path = firstPath;
  while (path) {
    const data = await spotifyApi(path);
    items.push(...(data.items || []));
    path = data.next ? data.next.replace("https://api.spotify.com/v1", "") : "";
  }
  return items;
}

async function loadSpotifyPlaylistTracks(playlistId) {
  try {
    const items = await loadSpotifyPages(`/playlists/${encodeURIComponent(playlistId)}/items?limit=50`);
    return items.map(mapSpotifyTrack).filter(Boolean);
  } catch (error) {
    if (/forbidden/i.test(error.message)) {
      throw new Error("Spotify открывает треки только в плейлистах, которые принадлежат вам или где вы соавтор. Этот плейлист можно открыть в Spotify.");
    }
    if (/not found/i.test(error.message)) {
      throw new Error("Этот плейлист Spotify сейчас недоступен в приложении. Откройте его в Spotify.");
    }
    throw error;
  }
}

async function searchSpotify(query) {
  const data = await spotifyApi(`/search?type=track&limit=10&q=${encodeURIComponent(query)}`);
  return (data.tracks?.items || []).map(mapSpotifyTrack).filter(Boolean);
}

function loadSpotifySdk() {
  if (window.Spotify) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector("script[data-spotify-sdk]");
    if (existing) {
      window.onSpotifyWebPlaybackSDKReady = resolve;
      return;
    }
    const script = document.createElement("script");
    script.src = "https://sdk.scdn.co/spotify-player.js";
    script.dataset.spotifySdk = "1";
    script.onerror = () => reject(new Error("Не удалось загрузить плеер Spotify"));
    window.onSpotifyWebPlaybackSDKReady = resolve;
    document.body.appendChild(script);
  });
}

async function connectSpotifyPlayer(onState) {
  await loadSpotifySdk();
  if (spotify.player) return;
  const player = new Spotify.Player({
    name: "Волна",
    getOAuthToken: async (cb) => cb(await spotifyToken()),
    volume: 0.85,
  });
  player.addListener("ready", ({ device_id }) => {
    spotify.deviceId = device_id;
    spotify.ready = true;
    spotify.error = "";
    onState?.({ type: "ready" });
  });
  player.addListener("not_ready", () => {
    spotify.ready = false;
    onState?.({ type: "not_ready" });
  });
  player.addListener("player_state_changed", (playback) => onState?.({ type: "playback", playback }));
  player.addListener("initialization_error", ({ message }) => {
    spotify.error = message;
    onState?.({ type: "error", message });
  });
  player.addListener("authentication_error", ({ message }) => {
    spotify.error = message;
    onState?.({ type: "error", message });
  });
  player.addListener("account_error", () => {
    spotify.error = "Этот аккаунт Spotify не может играть музыку в браузере. Нужен Premium.";
    onState?.({ type: "error", message: spotify.error });
  });
  await player.connect();
  spotify.player = player;
}

async function waitForSpotifyPlayer(timeoutMs = 8000) {
  const started = Date.now();
  while (!spotify.ready && Date.now() - started < timeoutMs) {
    if (spotify.error) throw new Error(spotify.error);
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  if (!spotify.ready || !spotify.deviceId) {
    throw new Error(spotify.error || "Плеер Spotify ещё не готов. Обновите страницу и нажмите трек ещё раз.");
  }
}

async function playSpotifyQueue(tracks, startTrack) {
  if (spotify.player?.activateElement) await spotify.player.activateElement();
  await waitForSpotifyPlayer();
  await spotifyApi(`/me/player/play?device_id=${encodeURIComponent(spotify.deviceId)}`, {
    method: "PUT",
    body: JSON.stringify({
      uris: tracks.map((track) => track.uri).filter(Boolean),
      offset: { uri: startTrack.uri },
    }),
  });
}

async function handleSpotifyCallback() {
  const params = new URLSearchParams(location.search);
  const code = params.get("code");
  const state = params.get("state");
  const error = params.get("error");
  if (!code && !error) return;
  history.replaceState({}, "", location.pathname);
  if (error) {
    spotify.error = "Вход в Spotify отменён";
    return;
  }
  if (state !== sessionStorage.getItem("spotify-state")) {
    spotify.error = "Не удалось проверить вход в Spotify";
    return;
  }
  await exchangeSpotifyCode(code);
  sessionStorage.removeItem("spotify-verifier");
  sessionStorage.removeItem("spotify-state");
}

async function restoreSpotifySession(onState) {
  loadSpotifySession();
  await handleSpotifyCallback();
  if (!(await spotifyToken())) return;
  await loadSpotifyLibrary();
  await connectSpotifyPlayer(onState);
}
