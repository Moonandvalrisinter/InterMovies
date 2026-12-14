const PURSTREAM_API_BASE = 'https://purstream-worke.a01083831422.workers.dev';

export class PurstreamError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN' } = {}) {
    super(message);
    this.name = 'PurstreamError';
    this.status = status;
    this.code = code;
  }
}

async function resolvePurstreamDirect(numericId, { signal } = {}) {
  const endpoint = `${PURSTREAM_API_BASE}/tmdb/${encodeURIComponent(String(numericId))}`;
  let response;

  try {
    response = await fetch(endpoint, {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new PurstreamError('Impossible de joindre le service de streaming.', {
      code: 'NETWORK_ERROR',
    });
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (response.status === 404) {
    throw new PurstreamError('Contenu indisponible', {
      status: 404,
      code: 'NOT_FOUND',
    });
  }

  if (!response.ok) {
    const detail = payload?.error || payload?.message || `Erreur HTTP ${response.status}`;
    throw new PurstreamError(detail, {
      status: response.status,
      code: 'API_ERROR',
    });
  }

  const rawUrls = Array.isArray(payload?.urls) ? payload.urls : [];
  // RÈGLE CRITIQUE : utiliser uniquement le lien direct (`url` / `original_url`), jamais `proxy_url`.
  const directUrls = rawUrls
    .map((entry, index) => {
      const directUrl = typeof entry?.url === 'string' && entry.url.trim()
        ? entry.url.trim()
        : (typeof entry?.original_url === 'string' && entry.original_url.trim() ? entry.original_url.trim() : '');

      if (!directUrl) return null;

      return {
        url: directUrl,
        name: typeof entry?.name === 'string' && entry.name.trim() ? entry.name.trim() : `Source ${index + 1}`,
        episode: typeof entry?.episode === 'string' && entry.episode.trim() ? entry.episode.trim() : null,
      };
    })
    .filter(Boolean);

  if (!directUrls.length) {
    throw new PurstreamError('Contenu indisponible', {
      status: 404,
      code: 'NO_STREAMS',
    });
  }

  return {
    internalId: payload?.internalId ?? null,
    tmdbId: payload?.tmdbId ?? numericId,
    title: payload?.title ?? '',
    type: payload?.type === 'tv' ? 'tv' : 'movie',
    count: directUrls.length,
    urls: directUrls,
    warning: typeof payload?.warning === 'string' && payload.warning.trim() ? payload.warning.trim() : null,
    provider: 'purstream',
  };
}

/**
 * Résout les flux directs Purstream pour un identifiant TMDB numérique,
 * avec bascule automatique sur Nartya si Purstream échoue.
 * À appeler UNIQUEMENT au moment de la lecture (jamais en avance, jamais en cache).
 * Ne retourne que les liens directs (`url` / `original_url`), jamais `proxy_url`.
 */
export async function resolveStream(tmdbId, { signal, forceFallback = false } = {}) {
  const numericId = Number(tmdbId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw new PurstreamError('Identifiant TMDB invalide pour la lecture.', {
      status: 400,
      code: 'INVALID_TMDB_ID',
    });
  }

  const trySecondaryProvider = async () => {
    const nartyaResolve = typeof window !== 'undefined' ? window.desktop?.nartyaResolve : null;
    if (typeof nartyaResolve !== 'function') return null;
    const fallbackData = await nartyaResolve(numericId);
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    if (fallbackData && Array.isArray(fallbackData.urls) && fallbackData.urls.length > 0) {
      return fallbackData;
    }
    return null;
  };

  if (forceFallback) {
    const fallbackData = await trySecondaryProvider();
    if (fallbackData) return fallbackData;
    throw new PurstreamError('Contenu indisponible', {
      status: 404,
      code: 'NO_STREAMS',
    });
  }

  try {
    return await resolvePurstreamDirect(numericId, { signal });
  } catch (purstreamError) {
    if (purstreamError?.name === 'AbortError') throw purstreamError;

    try {
      const fallbackData = await trySecondaryProvider();
      if (fallbackData) return fallbackData;
    } catch (fallbackError) {
      if (fallbackError?.name === 'AbortError') throw fallbackError;
    }

    throw purstreamError;
  }
}

const M3U8_PLAYER_EMBED_BASE = 'https://www.m3u8player.online/embed/m3u8';

/**
 * Construit l'URL d'intégration pour https://www.m3u8player.online à partir d'un lien direct.
 */
export function buildM3u8PlayerUrl(directUrl, { autoplay = true, muted = false } = {}) {
  if (typeof directUrl !== 'string' || !directUrl.trim()) return '';
  const params = new URLSearchParams({
    url: directUrl.trim(),
    autoplay: String(Boolean(autoplay)),
  });
  if (muted) params.set('muted', 'true');
  return `${M3U8_PLAYER_EMBED_BASE}?${params.toString()}`;
}

