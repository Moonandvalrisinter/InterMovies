import { useCallback, useEffect, useRef, useState } from 'react';
import Peer from 'peerjs';

const PEER_PREFIX = 'intermovies-wp-';
const REACTIONS = ['🔥', '😂', '😱', '❤️', '👏'];

function generateRoomCode() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `IM-${num}`;
}

export default function WatchPartyPanel({
  open,
  onClose,
  videoRef,
  item,
  username,
  selectedEpisode,
  onSelectEpisode,
  onStatusChange,
  autoJoinCode = '',
}) {
  const [role, setRole] = useState(null); // null | 'host' | 'guest'
  const [roomCode, setRoomCode] = useState('');
  const [joinInput, setJoinInput] = useState(autoJoinCode || '');
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');
  const [peerCount, setPeerCount] = useState(1);
  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState(false);

  const peerRef = useRef(null);
  const connsRef = useRef([]);
  const applyingRemoteRef = useRef(false);
  const pendingSyncRef = useRef(null);
  const autoJoinedRef = useRef('');
  const chatEndRef = useRef(null);
  const displayName = username || 'Invité';

  useEffect(() => {
    onStatusChange?.({ active: Boolean(role), role, roomCode, peerCount });
  }, [role, roomCode, peerCount, onStatusChange]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const addMessage = useCallback(msg => {
    setMessages(prev => [...prev.slice(-79), { id: `${Date.now()}-${Math.random()}`, ...msg }]);
  }, []);

  const broadcast = useCallback((payload, excludePeerId = null) => {
    connsRef.current.forEach(conn => {
      if (conn.open && conn.peer !== excludePeerId) {
        try {
          conn.send(payload);
        } catch {
          // ignore closed channel
        }
      }
    });
  }, []);

  const applyRemoteSync = useCallback(payload => {
    const video = videoRef.current;
    if (!video || video.readyState < 1) {
      pendingSyncRef.current = payload;
      return;
    }
    applyingRemoteRef.current = true;
    try {
      if (payload.episode && payload.episode !== selectedEpisode && onSelectEpisode) {
        onSelectEpisode(payload.episode);
      }
      if (typeof payload.currentTime === 'number' && Number.isFinite(payload.currentTime)) {
        const latency = payload.paused === false && payload.sentAt
          ? Math.min(2, Math.max(0, (Date.now() - payload.sentAt) / 1000))
          : 0;
        const targetTime = payload.currentTime + latency;
        const drift = Math.abs((video.currentTime || 0) - targetTime);
        if (drift > 0.8 || payload.action === 'seek' || payload.action === 'init') {
          video.currentTime = targetTime;
        }
      }
      if (payload.paused === false && video.paused) {
        video.play().catch(() => {});
      } else if (payload.paused === true && !video.paused) {
        video.pause();
      }
    } finally {
      setTimeout(() => {
        applyingRemoteRef.current = false;
      }, 300);
    }
  }, [videoRef, selectedEpisode, onSelectEpisode]);

  // Apply pending sync as soon as guest's video metadata is ready
  useEffect(() => {
    if (role !== 'guest') return undefined;
    const video = videoRef.current;
    if (!video) return undefined;
    const flushPending = () => {
      if (pendingSyncRef.current) {
        const next = pendingSyncRef.current;
        pendingSyncRef.current = null;
        applyRemoteSync(next);
      }
    };
    video.addEventListener('loadedmetadata', flushPending);
    video.addEventListener('canplay', flushPending);
    return () => {
      video.removeEventListener('loadedmetadata', flushPending);
      video.removeEventListener('canplay', flushPending);
    };
  }, [role, videoRef, applyRemoteSync]);

  const cleanupPeer = useCallback(() => {
    connsRef.current.forEach(conn => {
      try { conn.close(); } catch {}
    });
    connsRef.current = [];
    if (peerRef.current) {
      try { peerRef.current.destroy(); } catch {}
      peerRef.current = null;
    }
    setRole(null);
    setRoomCode('');
    setPeerCount(1);
    setConnecting(false);
    autoJoinedRef.current = '';
  }, []);

  useEffect(() => () => cleanupPeer(), [cleanupPeer]);

  // Host listens to local video events and broadcasts them
  useEffect(() => {
    if (role !== 'host') return undefined;
    const video = videoRef.current;
    if (!video) return undefined;

    const sendState = action => {
      if (applyingRemoteRef.current) return;
      broadcast({
        type: 'sync',
        action,
        currentTime: video.currentTime || 0,
        paused: video.paused,
        sentAt: Date.now(),
        episode: selectedEpisode || null,
      });
    };

    const onPlay = () => sendState('play');
    const onPause = () => sendState('pause');
    const onSeeked = () => sendState('seek');

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('seeked', onSeeked);
    const heartbeat = setInterval(() => sendState('heartbeat'), 2000);

    return () => {
      clearInterval(heartbeat);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('seeked', onSeeked);
    };
  }, [role, videoRef, broadcast, selectedEpisode]);

  const handleHostCreate = () => {
    cleanupPeer();
    setError('');
    setConnecting(true);
    const code = generateRoomCode();
    const peer = new Peer(`${PEER_PREFIX}${code}`);
    peerRef.current = peer;

    peer.on('open', () => {
      setRole('host');
      setRoomCode(code);
      setPeerCount(1);
      setConnecting(false);
      addMessage({ system: true, text: `Salon ${code} créé. Partage le code à tes amis !` });
    });

    peer.on('connection', conn => {
      conn.on('open', () => {
        connsRef.current = [...connsRef.current, conn];
        setPeerCount(connsRef.current.length + 1);
        const video = videoRef.current;
        conn.send({
          type: 'sync',
          action: 'init',
          currentTime: video?.currentTime || 0,
          paused: video ? video.paused : true,
          episode: selectedEpisode || null,
          item: item ? {
            id: item.id,
            tmdbId: item.tmdbId,
            name: item.name,
            kind: item.kind,
            year: item.year,
            score: item.score,
            genre: item.genre,
            duration: item.duration,
            poster: item.poster,
            backdrop: item.backdrop,
            description: item.description,
            ratingSource: item.ratingSource,
          } : null,
        });
      });

      conn.on('data', data => {
        if (!data || typeof data !== 'object') return;
        if (data.type === 'hello') {
          const msg = { system: true, text: `${data.sender || 'Un ami'} a rejoint la Watch Party.` };
          addMessage(msg);
          broadcast({ type: 'chat', ...msg }, conn.peer);
        } else if (data.type === 'chat') {
          addMessage({ sender: data.sender, text: data.text, time: data.time });
          broadcast(data, conn.peer);
        }
      });

      conn.on('close', () => {
        connsRef.current = connsRef.current.filter(c => c !== conn);
        setPeerCount(connsRef.current.length + 1);
      });
    });

    peer.on('error', err => {
      setConnecting(false);
      setError(err?.message || 'Impossible de créer la Watch Party.');
    });
  };

  const joinRoomByCode = useCallback(rawCode => {
    const cleaned = String(rawCode || '').trim().toUpperCase();
    if (!cleaned) return;
    cleanupPeer();
    setError('');
    setConnecting(true);

    const peer = new Peer();
    peerRef.current = peer;

    peer.on('open', () => {
      const conn = peer.connect(`${PEER_PREFIX}${cleaned}`, { reliable: true });
      conn.on('open', () => {
        connsRef.current = [conn];
        setRole('guest');
        setRoomCode(cleaned);
        setPeerCount(2);
        setConnecting(false);
        conn.send({ type: 'hello', sender: displayName });
        addMessage({ system: true, text: `Connecté au salon ${cleaned} !` });
      });

      conn.on('data', data => {
        if (!data || typeof data !== 'object') return;
        if (data.type === 'sync') {
          applyRemoteSync(data);
        } else if (data.type === 'chat') {
          addMessage({ sender: data.sender, text: data.text, time: data.time, system: data.system });
        }
      });

      conn.on('close', () => {
        addMessage({ system: true, text: 'L’hôte a fermé la Watch Party.' });
        cleanupPeer();
      });

      conn.on('error', () => {
        setConnecting(false);
        setError('Impossible de rejoindre ce salon.');
      });
    });

    peer.on('error', err => {
      setConnecting(false);
      setError(err?.type === 'peer-unavailable' ? `Salon ${cleaned} introuvable.` : (err?.message || 'Erreur de connexion.'));
    });
  }, [cleanupPeer, displayName, addMessage, applyRemoteSync]);

  const handleJoinRoom = event => {
    event?.preventDefault();
    joinRoomByCode(joinInput);
  };

  useEffect(() => {
    if (autoJoinCode && autoJoinedRef.current !== autoJoinCode && !role) {
      autoJoinedRef.current = autoJoinCode;
      setJoinInput(autoJoinCode);
      joinRoomByCode(autoJoinCode);
    }
  }, [autoJoinCode, role, joinRoomByCode]);

  const sendChat = textToSend => {
    const text = (textToSend ?? chatText).trim();
    if (!text || !role) return;
    const time = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const payload = { type: 'chat', sender: displayName, text, time };
    addMessage(payload);
    broadcast(payload);
    if (textToSend === undefined) setChatText('');
  };

  const handleCopyCode = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  if (!open) return null;

  return (
    <aside
      className="wp-drawer"
      onClick={e => e.stopPropagation()}
      onMouseDown={e => e.stopPropagation()}
      onKeyDown={e => e.stopPropagation()}
      aria-label="Watch Party"
    >
      <header className="wp-header">
        <div>
          <strong>Watch Party</strong>
          <span>{role ? `${roomCode} · ${peerCount} connecté${peerCount > 1 ? 's' : ''}` : 'Regarder ensemble en synchro'}</span>
        </div>
        <button type="button" className="cp-btn" onClick={onClose} aria-label="Fermer Watch Party">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </header>

      {!role ? (
        <div className="wp-setup">
          <p className="wp-intro">
            Crée un salon pour synchroniser automatiquement la lecture (play, pause, avance rapide) avec tes amis, ou rejoins un code existant.
          </p>

          <button type="button" className="accent-button wp-full-btn" onClick={handleHostCreate} disabled={connecting}>
            {connecting ? 'Création…' : 'Créer une Watch Party'}
          </button>

          <div className="wp-divider"><span>ou rejoindre</span></div>

          <form className="wp-join-form" onSubmit={handleJoinRoom}>
            <input
              type="text"
              value={joinInput}
              onChange={e => setJoinInput(e.target.value.toUpperCase())}
              placeholder="Code (ex. IM-4829)"
              maxLength={12}
              aria-label="Code du salon"
            />
            <button type="submit" className="quiet-button" disabled={connecting || !joinInput.trim()}>
              Rejoindre
            </button>
          </form>

          {error && <p className="wp-error">{error}</p>}
        </div>
      ) : (
        <>
          <div className="wp-room-bar">
            <div className="wp-code-pill">
              <span>{role === 'host' ? 'Hôte' : 'Invité'}</span>
              <strong>{roomCode}</strong>
            </div>
            <div className="wp-room-actions">
              <button type="button" className="wp-small-btn" onClick={handleCopyCode}>
                {copied ? 'Copié ✓' : 'Copier'}
              </button>
              <button type="button" className="wp-small-btn wp-leave" onClick={cleanupPeer}>
                Quitter
              </button>
            </div>
          </div>

          <div className="wp-chat-list">
            {messages.map(msg => (
              <div key={msg.id} className={`wp-msg${msg.system ? ' system' : ''}`}>
                {msg.system ? (
                  <span>{msg.text}</span>
                ) : (
                  <>
                    <div className="wp-msg-meta">
                      <strong>{msg.sender}</strong>
                      <span>{msg.time}</span>
                    </div>
                    <p>{msg.text}</p>
                  </>
                )}
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          <div className="wp-reactions">
            {REACTIONS.map(emoji => (
              <button key={emoji} type="button" className="wp-react-btn" onClick={() => sendChat(emoji)}>
                {emoji}
              </button>
            ))}
          </div>

          <form
            className="wp-chat-form"
            onSubmit={e => {
              e.preventDefault();
              sendChat();
            }}
          >
            <input
              type="text"
              value={chatText}
              onChange={e => setChatText(e.target.value)}
              placeholder="Envoyer un message…"
              maxLength={240}
            />
            <button type="submit" className="accent-button">Envoyer</button>
          </form>
        </>
      )}
    </aside>
  );
}
