import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import { resolveStream } from './purstream';
import WatchPartyPanel from './WatchPartyPanel';

function parseEpisodeCode(code) {
  const match = /^S(\d+)E(\d+)$/i.exec((code || '').trim());
  if (!match) return null;
  return { season: Number(match[1]), episode: Number(match[2]) };
}

function compareEpisodes(a, b) {
  const pa = parseEpisodeCode(a);
  const pb = parseEpisodeCode(b);
  if (pa && pb) {
    if (pa.season !== pb.season) return pa.season - pb.season;
    return pa.episode - pb.episode;
  }
  return String(a).localeCompare(String(b), 'fr', { numeric: true });
}

function isDirectVideoFile(url) {
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url || '');
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${ss}`;
  return `${m}:${ss}`;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export default function StreamPlayer({ item, username = '', onClose }) {
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [streamData, setStreamData] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedEpisode, setSelectedEpisode] = useState(item?.initialEpisode || null);
  const [selectedSourceIndex, setSelectedSourceIndex] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Custom player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [activeMenu, setActiveMenu] = useState(null); // null | 'audio' | 'settings'
  const [audioTracks, setAudioTracks] = useState([]);
  const [currentAudioTrack, setCurrentAudioTrack] = useState(-1);
  const [qualityLevels, setQualityLevels] = useState([]);
  const [currentQuality, setCurrentQuality] = useState(-1); // -1 = Auto
  const [hoverTime, setHoverTime] = useState(null);
  const [hoverPercent, setHoverPercent] = useState(0);
  const [watchPartyOpen, setWatchPartyOpen] = useState(Boolean(item?.openWatchParty));
  const [watchPartyStatus, setWatchPartyStatus] = useState({ active: false, peerCount: 1, roomCode: '' });

  const stageRef = useRef(null);
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const retryCountRef = useRef(0);
  const abortRef = useRef(null);
  const hideTimerRef = useRef(null);
  const timelineRef = useRef(null);
  const isSeekingRef = useRef(false);

  const tmdbId = item?.tmdbId;
  const isElectron = Boolean(window.desktop?.isElectron);

  const showControlsTemporarily = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      const video = videoRef.current;
      if (video && !video.paused && !activeMenu && !watchPartyOpen) {
        setControlsVisible(false);
      }
    }, 2600);
  }, [activeMenu, watchPartyOpen]);

  useEffect(() => {
    if (!isPlaying || activeMenu || watchPartyOpen) {
      setControlsVisible(true);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    } else {
      showControlsTemporarily();
    }
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [isPlaying, activeMenu, watchPartyOpen, showControlsTemporarily]);

  const loadStreams = useCallback(async ({ isAutoRetry = false, forceFallback = false } = {}) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (!isAutoRetry) {
      retryCountRef.current = 0;
    }

    setStatus('loading');
    setErrorMessage('');

    try {
      const data = await resolveStream(tmdbId, { signal: controller.signal, forceFallback });
      if (controller.signal.aborted) return;

      setStreamData(data);

      const episodes = Array.from(
        new Set(data.urls.map(entry => entry.episode).filter(Boolean))
      ).sort(compareEpisodes);

      setSelectedEpisode(current => {
        if (current && episodes.includes(current)) return current;
        return episodes[0] || null;
      });
      setSelectedSourceIndex(0);
      setStatus('ready');
    } catch (error) {
      if (error?.name === 'AbortError' || controller.signal.aborted) return;

      if (error?.code === 'NETWORK_ERROR' && retryCountRef.current < 1) {
        retryCountRef.current += 1;
        loadStreams({ isAutoRetry: true });
        return;
      }

      setStreamData(null);
      setErrorMessage(
        error?.status === 404 || error?.code === 'NOT_FOUND' || error?.code === 'NO_STREAMS'
          ? 'Contenu indisponible'
          : (error?.message || 'Impossible de charger le flux vidéo.')
      );
      setStatus('error');
    }
  }, [tmdbId]);

  useEffect(() => {
    loadStreams();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadStreams, reloadNonce]);

  const episodes = useMemo(() => {
    if (!streamData?.urls?.length) return [];
    return Array.from(
      new Set(streamData.urls.map(entry => entry.episode).filter(Boolean))
    ).sort(compareEpisodes);
  }, [streamData]);

  const availableSources = useMemo(() => {
    if (!streamData?.urls?.length) return [];
    if (!episodes.length) return streamData.urls;
    const activeEp = selectedEpisode || episodes[0];
    return streamData.urls.filter(entry => entry.episode === activeEp);
  }, [streamData, episodes, selectedEpisode]);

  const activeSource = availableSources[selectedSourceIndex] || availableSources[0] || null;

  const triggerStreamNetworkRetry = useCallback((detail = '') => {
    if (streamData?.provider === 'purstream' && retryCountRef.current < 1) {
      retryCountRef.current += 1;
      loadStreams({ isAutoRetry: true, forceFallback: true });
    } else if (retryCountRef.current < 1) {
      retryCountRef.current += 1;
      loadStreams({ isAutoRetry: true });
    } else {
      setStatus('error');
      setErrorMessage(
        detail
          ? `Le flux vidéo a rencontré une erreur réseau (${detail}). Réessayez pour obtenir un lien frais.`
          : 'Le flux vidéo a rencontré une erreur réseau. Réessayez pour obtenir un lien frais.'
      );
    }
  }, [loadStreams, streamData?.provider]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
    showControlsTemporarily();
  }, [showControlsTemporarily]);

  const seekBy = useCallback(delta => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + delta));
    showControlsTemporarily();
  }, [showControlsTemporarily]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.muted || video.volume === 0) {
      video.muted = false;
      if (video.volume === 0) video.volume = 0.7;
    } else {
      video.muted = true;
    }
    showControlsTemporarily();
  }, [showControlsTemporarily]);

  const toggleFullscreen = useCallback(() => {
    const target = stageRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      target.requestFullscreen?.().catch(() => {});
    }
    showControlsTemporarily();
  }, [showControlsTemporarily]);

  const togglePiP = useCallback(() => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) return;
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(() => {});
    } else {
      video.requestPictureInPicture?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const handleKey = event => {
      if (event.target?.tagName === 'SELECT' || event.target?.tagName === 'INPUT') return;
      if (event.key === 'Escape') {
        if (activeMenu) {
          setActiveMenu(null);
          return;
        }
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
          return;
        }
        onClose();
        return;
      }
      if (status !== 'ready') return;
      if (event.key === ' ' || event.key.toLowerCase() === 'k') {
        event.preventDefault();
        togglePlay();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        seekBy(10);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        seekBy(-10);
      } else if (event.key.toLowerCase() === 'm') {
        event.preventDefault();
        toggleMute();
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault();
        toggleFullscreen();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        const video = videoRef.current;
        if (video) {
          video.muted = false;
          video.volume = Math.min(1, Number((video.volume + 0.1).toFixed(2)));
        }
        showControlsTemporarily();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        const video = videoRef.current;
        if (video) {
          video.volume = Math.max(0, Number((video.volume - 0.1).toFixed(2)));
        }
        showControlsTemporarily();
      }
    };
    document.addEventListener('keydown', handleKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.classList.remove('modal-open');
    };
  }, [onClose, status, activeMenu, togglePlay, seekBy, toggleMute, toggleFullscreen, showControlsTemporarily]);

  useEffect(() => {
    if (status !== 'ready' || !activeSource?.url || !videoRef.current) return undefined;

    const video = videoRef.current;
    const streamUrl = activeSource.url;

    setCurrentTime(0);
    setDuration(0);
    setBufferedEnd(0);
    setIsBuffering(true);
    setAudioTracks([]);
    setQualityLevels([]);
    setCurrentQuality(-1);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => setIsBuffering(false);
    const onCanPlay = () => setIsBuffering(false);
    const onTimeUpdate = () => {
      if (!isSeekingRef.current) setCurrentTime(video.currentTime || 0);
      if (video.buffered?.length) {
        setBufferedEnd(video.buffered.end(video.buffered.length - 1));
      }
    };
    const onLoadedMetadata = () => setDuration(video.duration || 0);
    const onDurationChange = () => setDuration(video.duration || 0);
    const onVolumeChange = () => {
      setVolume(video.volume);
      setIsMuted(video.muted || video.volume === 0);
    };
    const onRateChange = () => setPlaybackRate(video.playbackRate);

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('durationchange', onDurationChange);
    video.addEventListener('volumechange', onVolumeChange);
    video.addEventListener('ratechange', onRateChange);

    const cleanupVideoListeners = () => {
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('durationchange', onDurationChange);
      video.removeEventListener('volumechange', onVolumeChange);
      video.removeEventListener('ratechange', onRateChange);
    };

    const useNativeDirect = isDirectVideoFile(streamUrl);

    if (!useNativeDirect && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        enableWebVTT: false,
        maxBufferLength: 60,
        maxMaxBufferLength: 120,
        maxBufferSize: 120 * 1000 * 1000,
        startLevel: -1,
      });
      hlsRef.current = hls;

      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
        const levels = (data?.levels || []).map((lvl, idx) => ({
          index: idx,
          label: lvl.height ? `${lvl.height}p` : `Niveau ${idx + 1}`,
          height: lvl.height || 0,
        }));
        setQualityLevels(levels);
        setCurrentQuality(hls.currentLevel);
        video.play().catch(() => {});
      });

      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, (_, data) => {
        const tracks = (data?.audioTracks || []).map((track, idx) => ({
          index: idx,
          name: track.name || track.lang || `Piste ${idx + 1}`,
          lang: track.lang || '',
        }));
        setAudioTracks(tracks);
        setCurrentAudioTrack(hls.audioTrack);
      });

      hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, (_, data) => {
        setCurrentAudioTrack(data.id);
      });

      hls.on(Hls.Events.ERROR, (_, data) => {
        console.error('[StreamPlayer] HLS error:', data);
        const failedUrl = data?.url || data?.context?.url || '';
        if (/\.vtt(\?.*)?$/i.test(failedUrl) || data?.context?.type === 'subtitleTrack') {
          return;
        }
        if (!data?.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          const code = data?.response?.code ? `HTTP ${data.response.code}` : '';
          const detail = [data?.details, code].filter(Boolean).join(' · ');
          hls.destroy();
          hlsRef.current = null;
          triggerStreamNetworkRetry(detail);
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
        } else {
          hls.destroy();
          hlsRef.current = null;
          setStatus('error');
          setErrorMessage(`Erreur de lecture du flux vidéo (${data?.details || 'inconnue'}).`);
        }
      });

      return () => {
        cleanupVideoListeners();
        hls.destroy();
        if (hlsRef.current === hls) hlsRef.current = null;
      };
    }

    video.src = streamUrl;
    const handleCanPlay = () => video.play().catch(() => {});
    const handleError = () => triggerStreamNetworkRetry();
    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('error', handleError);

    return () => {
      cleanupVideoListeners();
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('error', handleError);
      video.removeAttribute('src');
      video.load();
    };
  }, [status, activeSource, triggerStreamNetworkRetry]);

  const handleEpisodeChange = episode => {
    setSelectedEpisode(episode);
    setSelectedSourceIndex(0);
  };

  const handleSelectAudio = index => {
    if (hlsRef.current) {
      hlsRef.current.audioTrack = index;
      setCurrentAudioTrack(index);
    }
    setActiveMenu(null);
  };

  const handleSelectQuality = levelIndex => {
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
      setCurrentQuality(levelIndex);
    }
    setActiveMenu(null);
  };

  const handleSelectSpeed = rate => {
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
      setPlaybackRate(rate);
    }
    setActiveMenu(null);
  };

  const seekFromClientX = clientX => {
    const bar = timelineRef.current;
    const video = videoRef.current;
    if (!bar || !video || !duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const nextTime = ratio * duration;
    video.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleTimelinePointerDown = event => {
    event.preventDefault();
    isSeekingRef.current = true;
    seekFromClientX(event.clientX);

    const onMove = moveEvent => seekFromClientX(moveEvent.clientX);
    const onUp = () => {
      isSeekingRef.current = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleTimelineMouseMove = event => {
    const bar = timelineRef.current;
    if (!bar || !duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    setHoverPercent(ratio * 100);
    setHoverTime(ratio * duration);
  };

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPercent = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0;

  return (
    <div
      className={`player-screen${isElectron ? ' in-electron' : ''}${status === 'ready' && !controlsVisible ? ' controls-hidden' : ''}`}
      style={{
        backgroundImage: `linear-gradient(180deg, rgba(7,7,7,.92), rgba(7,7,7,.97)), url("${item.backdrop}")`,
      }}
      onMouseMove={status === 'ready' ? showControlsTemporarily : undefined}
    >
      <header className={`player-topbar${status === 'ready' ? ' player-topbar-floating' : ''}`}>
        <button className="player-back" onClick={onClose}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
          Retour au catalogue
        </button>

        <div className="player-title-group">
          <strong>{streamData?.title || item.name}</strong>
          <span>
            {item.kind} · {item.year}
            {selectedEpisode ? ` · ${selectedEpisode}` : ''}
          </span>
        </div>

        <div className="player-actions">
          {status === 'ready' && episodes.length > 0 && (
            <select
              className="player-episode-topbar"
              aria-label="Choisir un épisode"
              value={selectedEpisode || episodes[0]}
              onChange={event => handleEpisodeChange(event.target.value)}
            >
              {episodes.map(ep => (
                <option key={ep} value={ep}>
                  {ep}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="player-refresh"
            onClick={() => setReloadNonce(n => n + 1)}
            disabled={status === 'loading'}
            title="Résoudre à nouveau les liens directs"
          >
            Actualiser le flux
          </button>
        </div>
      </header>

      {streamData?.warning && (
        <div className="player-warning" role="status">
          <strong>Avertissement :</strong> {streamData.warning}
        </div>
      )}

      <div className="player-stage">
        {status === 'loading' && (
          <div className="player-state" role="status" aria-live="polite">
            <div className="player-spinner" />
            <strong>Résolution du flux en cours…</strong>
            <p>Récupération d’un lien direct frais pour {item.name}.</p>
          </div>
        )}

        {status === 'error' && (
          <div className="player-state player-state-error" role="alert">
            <strong>{errorMessage || 'Contenu indisponible'}</strong>
            <p>
              {errorMessage === 'Contenu indisponible'
                ? 'Ce titre n’est pas disponible sur le service de streaming pour le moment.'
                : 'Vérifiez votre connexion ou relancez la résolution pour obtenir un nouveau lien.'}
            </p>
            <div className="player-error-actions">
              <button type="button" className="accent-button" onClick={() => setReloadNonce(n => n + 1)}>
                Réessayer
              </button>
              <button type="button" className="quiet-button" onClick={onClose}>
                Fermer
              </button>
            </div>
          </div>
        )}

        {status === 'ready' && activeSource?.url && (
          <div
            ref={stageRef}
            className={`player-video-wrap${controlsVisible ? ' controls-visible' : ' controls-hidden'}${isFullscreen ? ' is-fullscreen' : ''}`}
            onMouseMove={showControlsTemporarily}
            onMouseLeave={() => {
              if (isPlaying && !activeMenu) setControlsVisible(false);
            }}
          >
            <video
              ref={videoRef}
              className="player-video"
              playsInline
              poster={item.backdrop}
              onClick={() => {
                if (activeMenu) setActiveMenu(null);
                else togglePlay();
              }}
              onDoubleClick={toggleFullscreen}
            />

            {isBuffering && (
              <div className="cp-center-indicator" aria-hidden="true">
                <div className="player-spinner" />
              </div>
            )}

            {!isPlaying && !isBuffering && (
              <button
                type="button"
                className="cp-big-play"
                onClick={togglePlay}
                aria-label="Lire la vidéo"
              >
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.02-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
                </svg>
              </button>
            )}

            <div className="cp-overlay" onClick={event => event.stopPropagation()}>
              <div
                ref={timelineRef}
                className="cp-timeline"
                onPointerDown={handleTimelinePointerDown}
                onMouseMove={handleTimelineMouseMove}
                onMouseLeave={() => setHoverTime(null)}
                role="slider"
                aria-label="Progression de la vidéo"
                aria-valuemin={0}
                aria-valuemax={Math.floor(duration)}
                aria-valuenow={Math.floor(currentTime)}
              >
                {hoverTime !== null && (
                  <div className="cp-tooltip" style={{ left: `${hoverPercent}%` }}>
                    {formatTime(hoverTime)}
                  </div>
                )}
                <div className="cp-track">
                  <div className="cp-buffered" style={{ width: `${bufferedPercent}%` }} />
                  <div className="cp-progress" style={{ width: `${progressPercent}%` }}>
                    <span className="cp-thumb" />
                  </div>
                </div>
              </div>

              <div className="cp-bar">
                <div className="cp-left">
                  <button type="button" className="cp-btn" onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Lecture'} title={isPlaying ? 'Pause (Espace)' : 'Lecture (Espace)'}>
                    {isPlaying ? (
                      <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <rect x="6" y="4" width="4" height="16" rx="1" />
                        <rect x="14" y="4" width="4" height="16" rx="1" />
                      </svg>
                    ) : (
                      <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.02-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
                      </svg>
                    )}
                  </button>

                  <button type="button" className="cp-btn" onClick={() => seekBy(-10)} aria-label="Reculer de 10 secondes" title="-10s (Flèche gauche)">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                      <path d="M3 3v5h5" />
                    </svg>
                  </button>

                  <button type="button" className="cp-btn" onClick={() => seekBy(10)} aria-label="Avancer de 10 secondes" title="+10s (Flèche droite)">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                      <path d="M21 3v5h-5" />
                    </svg>
                  </button>

                  <div className="cp-volume-group">
                    <button type="button" className="cp-btn" onClick={toggleMute} aria-label={isMuted ? 'Activer le son' : 'Couper le son'} title="Son (M)">
                      {isMuted || volume === 0 ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                          <path d="m22 9-6 6" />
                          <path d="m16 9 6 6" />
                        </svg>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                        </svg>
                      )}
                    </button>
                    <input
                      type="range"
                      className="cp-volume-slider"
                      min="0"
                      max="1"
                      step="0.02"
                      value={isMuted ? 0 : volume}
                      onChange={event => {
                        const next = Number(event.target.value);
                        if (videoRef.current) {
                          videoRef.current.volume = next;
                          videoRef.current.muted = next === 0;
                        }
                      }}
                      aria-label="Volume"
                    />
                  </div>

                  <span className="cp-time">
                    {formatTime(currentTime)} <span>/</span> {formatTime(duration)}
                  </span>
                </div>

                <div className="cp-right">
                  <button
                    type="button"
                    className={`cp-btn cp-pill-btn${watchPartyOpen || watchPartyStatus.active ? ' active' : ''}`}
                    onClick={() => setWatchPartyOpen(v => !v)}
                    title="Watch Party (regarder ensemble)"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                    <span>{watchPartyStatus.active ? `${watchPartyStatus.roomCode} (${watchPartyStatus.peerCount})` : 'Watch Party'}</span>
                  </button>

                  {audioTracks.length > 1 && (
                    <div className="cp-menu-wrap">
                      <button
                        type="button"
                        className={`cp-btn cp-pill-btn${activeMenu === 'audio' ? ' active' : ''}`}
                        onClick={() => setActiveMenu(m => (m === 'audio' ? null : 'audio'))}
                        title="Piste audio"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                          <line x1="12" x2="12" y1="19" y2="22" />
                        </svg>
                        <span>{audioTracks[currentAudioTrack]?.name || 'Audio'}</span>
                      </button>
                      {activeMenu === 'audio' && (
                        <div className="cp-popover">
                          <div className="cp-popover-title">Audio</div>
                          {audioTracks.map(track => (
                            <button
                              key={track.index}
                              type="button"
                              className={`cp-popover-item${track.index === currentAudioTrack ? ' active' : ''}`}
                              onClick={() => handleSelectAudio(track.index)}
                            >
                              {track.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="cp-menu-wrap">
                    <button
                      type="button"
                      className={`cp-btn${activeMenu === 'settings' ? ' active' : ''}`}
                      onClick={() => setActiveMenu(m => (m === 'settings' ? null : 'settings'))}
                      aria-label="Paramètres"
                      title="Paramètres"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="3" />
                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                      </svg>
                    </button>

                    {activeMenu === 'settings' && (
                      <div className="cp-popover cp-popover-wide">
                        {qualityLevels.length > 0 && (
                          <div className="cp-popover-section">
                            <div className="cp-popover-title">Qualité</div>
                            <div className="cp-popover-row">
                              <button
                                type="button"
                                className={`cp-chip${currentQuality === -1 ? ' active' : ''}`}
                                onClick={() => handleSelectQuality(-1)}
                              >
                                Auto
                              </button>
                              {qualityLevels.map(lvl => (
                                <button
                                  key={lvl.index}
                                  type="button"
                                  className={`cp-chip${currentQuality === lvl.index ? ' active' : ''}`}
                                  onClick={() => handleSelectQuality(lvl.index)}
                                >
                                  {lvl.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="cp-popover-section">
                          <div className="cp-popover-title">Vitesse</div>
                          <div className="cp-popover-row">
                            {SPEED_OPTIONS.map(rate => (
                              <button
                                key={rate}
                                type="button"
                                className={`cp-chip${playbackRate === rate ? ' active' : ''}`}
                                onClick={() => handleSelectSpeed(rate)}
                              >
                                {rate}×
                              </button>
                            ))}
                          </div>
                        </div>

                        {availableSources.length > 1 && (
                          <div className="cp-popover-section">
                            <div className="cp-popover-title">Serveur</div>
                            <div className="cp-popover-row">
                              {availableSources.map((source, index) => (
                                <button
                                  key={`${source.name}-${index}`}
                                  type="button"
                                  className={`cp-chip${index === selectedSourceIndex ? ' active' : ''}`}
                                  onClick={() => {
                                    setSelectedSourceIndex(index);
                                    setActiveMenu(null);
                                  }}
                                >
                                  {source.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {document.pictureInPictureEnabled && (
                    <button type="button" className="cp-btn" onClick={togglePiP} aria-label="Image dans l'image" title="Image dans l'image">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="2" y="4" width="20" height="16" rx="2" />
                        <rect x="12" y="11" width="8" height="6" rx="1" fill="currentColor" />
                      </svg>
                    </button>
                  )}

                  <button type="button" className="cp-btn" onClick={toggleFullscreen} aria-label="Plein écran" title="Plein écran (F)">
                    {isFullscreen ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                        <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                        <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                        <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
                      </svg>
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                        <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                        <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                        <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            </div>
            <WatchPartyPanel
              open={watchPartyOpen}
              onClose={() => setWatchPartyOpen(false)}
              videoRef={videoRef}
              item={item}
              username={username}
              selectedEpisode={selectedEpisode}
              onSelectEpisode={handleEpisodeChange}
              onStatusChange={setWatchPartyStatus}
              autoJoinCode={item?.joinCode || ''}
            />
          </div>
        )}
      </div>
    </div>
  );
}
