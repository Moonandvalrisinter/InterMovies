const { app, BrowserWindow, ipcMain, session } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Optimisations GPU & décodage vidéo matériel pour Electron
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('enable-hardware-overlays', 'single-fullscreen,single-on-top,underlay');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

let mainWindow;

function tmdbCredentials() {
  let local = {};
  try {
    const contents = fs.readFileSync(path.join(__dirname, 'tmdb-credentials.local.json'), 'utf8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(contents);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid TMDB credentials.');
    local = parsed;
  } catch (error) {
    if (error.code !== 'ENOENT') throw new Error('Le fichier local des identifiants TMDB est invalide.');
  }
  return {
    apiKey: process.env.INTERMOVIES_TMDB_API_KEY?.trim() || (typeof local.apiKey === 'string' ? local.apiKey.trim() : ''),
    accessToken: process.env.INTERMOVIES_TMDB_ACCESS_TOKEN?.trim() || (typeof local.accessToken === 'string' ? local.accessToken.trim() : ''),
  };
}

async function tmdbRequest(endpoint, params = {}) {
  const { apiKey, accessToken } = tmdbCredentials();
  if (!apiKey && !accessToken) throw new Error('TMDB n’est pas configuré sur cette application.');
  const url = new URL(`https://api.themoviedb.org/3/${endpoint}`);
  if (!accessToken) url.searchParams.set('api_key', apiKey);
  url.searchParams.set('language', 'fr-FR');
  Object.entries(params).forEach(([name, value]) => url.searchParams.set(name, String(value)));
  const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
  if (response.status === 401) throw new Error('TMDB a refusé les identifiants configurés par l’application.');
  if (!response.ok) throw new Error(`TMDB n’a pas répondu correctement (HTTP ${response.status}).`);
  return response.json();
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 360,
    minHeight: 600,
    backgroundColor: '#080808',
    title: 'Intermovies',
    frame: false,
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) mainWindow.loadURL(devUrl);
  else mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  mainWindow.on('maximize', () => mainWindow.webContents.send('window:maximized', true));
  mainWindow.on('unmaximize', () => mainWindow.webContents.send('window:maximized', false));
}

app.whenReady().then(() => {
  const PURSTREAM_REFERER = 'https://purstream.eat/';
  const PURSTREAM_ORIGIN = 'https://purstream.eat';
  const CHROME_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';

  const isExternalStreamUrl = rawUrl => {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      if (host === '127.0.0.1' || host === 'localhost') return false;
      if (host.endsWith('themoviedb.org') || host.endsWith('tmdb.org') || host.endsWith('unsplash.com')) return false;
      if (host.endsWith('youtube.com') || host.endsWith('youtu.be') || host.endsWith('ytimg.com') || host.endsWith('googlevideo.com') || host.endsWith('ggpht.com') || host.endsWith('google.com')) return false;
      if (host.endsWith('peerjs.com')) return false;
      if (host === 'purstream-worke.a01083831422.workers.dev') return false;
      if (host === 'novastream-auth.a01083831422.workers.dev') return false;
      if (host === 'movie.nartya.app') return false;
      return true;
    } catch {
      return false;
    }
  };

  session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
    if (isExternalStreamUrl(details.url)) {
      const headers = { ...details.requestHeaders };
      delete headers.Origin;
      delete headers.origin;
      delete headers.Referer;
      delete headers.referer;
      delete headers['User-Agent'];
      delete headers['user-agent'];
      headers.Origin = PURSTREAM_ORIGIN;
      headers.Referer = PURSTREAM_REFERER;
      headers['User-Agent'] = CHROME_USER_AGENT;
      callback({ requestHeaders: headers });
      return;
    }
    callback({ requestHeaders: details.requestHeaders });
  });

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    if (isExternalStreamUrl(details.url)) {
      const headers = { ...details.responseHeaders };
      for (const key of Object.keys(headers)) {
        if (key.toLowerCase() === 'access-control-allow-origin') {
          delete headers[key];
        }
      }
      headers['Access-Control-Allow-Origin'] = ['*'];
      callback({ responseHeaders: headers });
      return;
    }
    callback({ responseHeaders: details.responseHeaders });
  });

  ipcMain.handle('system:username', () => {
    try {
      const raw = os.userInfo().username || process.env.USERNAME || process.env.USER || '';
      const clean = raw.trim();
      return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : '';
    } catch {
      return '';
    }
  });
  ipcMain.handle('tmdb:status', () => {
    const { apiKey, accessToken } = tmdbCredentials();
    return { configured: Boolean(apiKey || accessToken) };
  });
  ipcMain.handle('tmdb:catalog', async () => {
    const [
      trendingMovies,
      popularMovies,
      topRatedMovies,
      nowPlayingMovies,
      trendingShows,
      popularShows,
      topRatedShows,
      onTheAirShows,
      anime,
    ] = await Promise.all([
      tmdbRequest('trending/movie/week', { page: 1 }),
      tmdbRequest('movie/popular', { page: 1 }),
      tmdbRequest('movie/top_rated', { page: 1 }),
      tmdbRequest('movie/now_playing', { page: 1 }),
      tmdbRequest('trending/tv/week', { page: 1 }),
      tmdbRequest('tv/popular', { page: 1 }),
      tmdbRequest('tv/top_rated', { page: 1 }),
      tmdbRequest('tv/on_the_air', { page: 1 }),
      tmdbRequest('discover/tv', { with_genres: 16, with_original_language: 'ja', sort_by: 'vote_average.desc', 'vote_count.gte': 20, page: 1 }),
    ]);
    const dedupe = lists => {
      const seen = new Set();
      return lists.flat().filter(item => {
        if (!item?.id || seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      });
    };
    const movies = dedupe([
      trendingMovies.results || [],
      nowPlayingMovies.results || [],
      popularMovies.results || [],
      topRatedMovies.results || [],
    ]);
    const shows = dedupe([
      trendingShows.results || [],
      onTheAirShows.results || [],
      popularShows.results || [],
      topRatedShows.results || [],
    ]);
    return { movies, shows, anime: anime.results };
  });
  ipcMain.handle('tmdb:search', async (_, query) => {
    if (typeof query !== 'string' || query.trim().length < 2 || query.length > 120) return [];
    const result = await tmdbRequest('search/multi', { query: query.trim(), include_adult: false, page: 1 });
    return result.results.filter(item => item.media_type === 'movie' || item.media_type === 'tv').slice(0, 30);
  });
  ipcMain.handle('tmdb:studio', async (_, studioId) => {
    const configs = {
      marvel: {
        movies: { with_companies: 420, sort_by: 'popularity.desc', page: 1 },
        tv: { with_companies: 420, sort_by: 'popularity.desc', page: 1 },
      },
      dc: {
        movies: { with_companies: '9993|128064', sort_by: 'popularity.desc', page: 1 },
        tv: { with_companies: '9993|128064', sort_by: 'popularity.desc', page: 1 },
      },
      netflix: {
        movies: { with_watch_providers: 8, watch_region: 'FR', sort_by: 'popularity.desc', page: 1 },
        tv: { with_networks: 213, sort_by: 'popularity.desc', page: 1 },
      },
      prime: {
        movies: { with_watch_providers: 119, watch_region: 'FR', sort_by: 'popularity.desc', page: 1 },
        tv: { with_networks: 1024, sort_by: 'popularity.desc', page: 1 },
      },
      starwars: {
        movies: { with_companies: 1, sort_by: 'popularity.desc', page: 1 },
        tv: { with_companies: 1, sort_by: 'popularity.desc', page: 1 },
      },
      disney: {
        movies: { with_companies: '2|3', sort_by: 'popularity.desc', page: 1 },
        tv: { with_networks: 2739, sort_by: 'popularity.desc', page: 1 },
      },
    };
    const cfg = configs[studioId];
    if (!cfg) return { movies: [], shows: [] };
    const [moviesRes, tvRes] = await Promise.all([
      tmdbRequest('discover/movie', cfg.movies).catch(() => ({ results: [] })),
      tmdbRequest('discover/tv', cfg.tv).catch(() => ({ results: [] })),
    ]);
    return { movies: moviesRes.results || [], shows: tvRes.results || [] };
  });
  ipcMain.handle('tmdb:details', async (_, { tmdbId, mediaType } = {}) => {
    const numericId = Number(tmdbId);
    const type = mediaType === 'tv' ? 'tv' : 'movie';
    if (!Number.isInteger(numericId) || numericId <= 0) return null;
    const details = await tmdbRequest(`${type}/${numericId}`, { append_to_response: 'credits,reviews' });
    let reviews = details.reviews?.results || [];
    if (!reviews.length) {
      try {
        const enReviews = await tmdbRequest(`${type}/${numericId}/reviews`, { language: 'en-US', page: 1 });
        reviews = enReviews.results || [];
      } catch {
        reviews = [];
      }
    }
    return {
      tagline: details.tagline || '',
      overview: details.overview || '',
      runtime: details.runtime || (Array.isArray(details.episode_run_time) ? details.episode_run_time[0] : null) || null,
      numberOfSeasons: details.number_of_seasons || null,
      seasons: type === 'tv'
        ? (details.seasons || [])
            .filter(s => s.season_number > 0)
            .map(s => ({
              seasonNumber: s.season_number,
              name: s.name || `Saison ${s.season_number}`,
              episodeCount: s.episode_count || 0,
            }))
        : [],
      genres: (details.genres || []).map(g => g.name).filter(Boolean),
      voteCount: details.vote_count || 0,
      cast: (details.credits?.cast || []).slice(0, 14).map(person => ({
        id: person.id,
        name: person.name,
        character: person.character || '',
        photo: person.profile_path ? `https://image.tmdb.org/t/p/w185${person.profile_path}` : '',
      })),
      directors: (details.credits?.crew || [])
        .filter(member => member.job === 'Director')
        .slice(0, 3)
        .map(member => member.name),
      reviews: reviews.slice(0, 6).map(rev => ({
        id: rev.id,
        author: rev.author || rev.author_details?.username || 'Spectateur',
        avatar: rev.author_details?.avatar_path
          ? (rev.author_details.avatar_path.startsWith('/http')
              ? rev.author_details.avatar_path.slice(1)
              : `https://image.tmdb.org/t/p/w185${rev.author_details.avatar_path}`)
          : '',
        rating: typeof rev.author_details?.rating === 'number' ? rev.author_details.rating : null,
        content: rev.content || '',
        createdAt: rev.created_at || '',
      })),
    };
  });
  ipcMain.handle('tmdb:season', async (_, { tmdbId, seasonNumber } = {}) => {
    const numericId = Number(tmdbId);
    const numSeason = Number(seasonNumber);
    if (!Number.isInteger(numericId) || numericId <= 0 || !Number.isInteger(numSeason) || numSeason <= 0) return [];
    const data = await tmdbRequest(`tv/${numericId}/season/${numSeason}`);
    const sPad = String(numSeason).padStart(2, '0');
    return (data.episodes || []).map(ep => ({
      id: ep.id,
      episodeNumber: ep.episode_number,
      code: `S${sPad}E${String(ep.episode_number).padStart(2, '0')}`,
      name: ep.name || `Épisode ${ep.episode_number}`,
      overview: ep.overview || '',
      runtime: ep.runtime || null,
      still: ep.still_path ? `https://image.tmdb.org/t/p/w500${ep.still_path}` : '',
    }));
  });

  ipcMain.handle('nartya:resolve', async (_, { tmdbId } = {}) => {
    const numericId = Number(tmdbId);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      throw new Error('Identifiant TMDB invalide.');
    }

    let token = process.env.NARTYA_TOKEN?.trim() || '';
    if (!token) {
      try {
        const workerRes = await fetch('https://novastream-auth.a01083831422.workers.dev/access-token', {
          signal: AbortSignal.timeout(10000),
        });
        if (workerRes.ok) {
          token = (await workerRes.text()).trim();
        }
      } catch {
        // Fallback sur le stockage local ci-dessous
      }
    }
    if (!token) {
      const leveldbDir = path.join(
        process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'),
        'nartya-movie',
        'Local Storage',
        'leveldb'
      );
      if (fs.existsSync(leveldbDir)) {
        const files = fs
          .readdirSync(leveldbDir)
          .filter(f => f.endsWith('.log') || f.endsWith('.ldb'))
          .map(f => {
            const fullPath = path.join(leveldbDir, f);
            return { fullPath, mtime: fs.statSync(fullPath).mtimeMs };
          })
          .sort((a, b) => b.mtime - a.mtime);

        const jwtRegex = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
        for (const file of files) {
          const content = fs.readFileSync(file.fullPath, 'latin1');
          const matches = content.match(jwtRegex);
          if (matches && matches.length > 0) {
            token = matches[matches.length - 1];
            break;
          }
        }
      }
    }

    if (!token) {
      throw new Error('Aucun token de lecture trouvé.');
    }

    const authHeaders = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    };

    const sourcesRes = await fetch(`https://movie.nartya.app/v1/sources/movie/${encodeURIComponent(String(numericId))}`, {
      headers: authHeaders,
      signal: AbortSignal.timeout(15000),
    });
    if (!sourcesRes.ok) {
      throw new Error(`Sources secondaires HTTP ${sourcesRes.status}`);
    }
    const sourcesData = await sourcesRes.json();
    const rawSources = Array.isArray(sourcesData?.sources) ? sourcesData.sources : [];
    if (!rawSources.length) {
      throw new Error('Aucune source secondaire disponible.');
    }

    const bestId = sourcesData?.best;
    const orderedSources = [...rawSources].sort((a, b) => {
      if (a?.id === bestId) return -1;
      if (b?.id === bestId) return 1;
      return 0;
    });

    const resolved = await Promise.allSettled(
      orderedSources.map(async (src, index) => {
        if (!src?.token) return null;
        const streamRes = await fetch(`https://movie.nartya.app/v1/stream/${encodeURIComponent(src.token)}`, {
          headers: authHeaders,
          signal: AbortSignal.timeout(15000),
        });
        if (!streamRes.ok) return null;
        const streamJson = await streamRes.json();
        const directUrl = typeof streamJson?.url === 'string' ? streamJson.url.trim() : '';
        if (!directUrl) return null;

        const parts = [src.lang, src.label].filter(Boolean);
        const name = parts.length ? `NovaStream (${parts.join(' · ')})` : `NovaStream ${index + 1}`;
        return { url: directUrl, name, episode: null };
      })
    );

    const directUrls = resolved
      .filter(r => r.status === 'fulfilled' && r.value)
      .map(r => r.value);

    if (!directUrls.length) {
      throw new Error('Aucun flux secondaire résolu.');
    }

    return {
      internalId: null,
      tmdbId: numericId,
      title: '',
      type: 'movie',
      count: directUrls.length,
      urls: directUrls,
      warning: null,
      provider: 'novastream',
    };
  });

  ipcMain.on('window:action', (event, action) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window) return;
    if (action === 'minimize') window.minimize();
    if (action === 'toggle-maximize') {
      if (window.isMaximized()) window.unmaximize();
      else window.maximize();
    }
    if (action === 'close') window.close();
  });

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
