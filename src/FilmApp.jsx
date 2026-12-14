import { useEffect, useMemo, useRef, useState } from 'react';
import Peer from 'peerjs';
import StreamPlayer from './StreamPlayer';
import StudioIntro from './StudioIntro';

const artwork = [
  'photo-1462331940025-496dfbfc7564',
  'photo-1519608487953-e999c86e7455',
  'photo-1448375240586-882707db888b',
  'photo-1500530855697-b586d89ba3ee',
  'photo-1519681393784-d120267933ba',
  'photo-1507525428034-b723cf961d3e',
  'photo-1470252649378-9c29740c9fa8',
  'photo-1511818966892-d7d671e672a2',
  'photo-1534447677768-be436bb09401',
  'photo-1535223289827-42f1e9919769',
  'photo-1500534314209-a25ddb2bd429',
  'photo-1518709268805-4e9042af9f23',
];
const image = (id, width = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;
const title = (id, tmdbId, name, kind, year, score, genre, duration, imageIndex, description) => ({
  id, tmdbId, name, kind, year, score, genre, duration, poster: image(artwork[imageIndex % artwork.length], 800),
  backdrop: image(artwork[imageIndex % artwork.length], 1800), description, ratingSource: 'IMDb',
});

const catalog = [
  title('shawshank', 278, 'Les Évadés', 'Film', 1994, 9.3, 'Drame', '2 h 22', 2, 'Condamné à perpétuité, Andy Dufresne refuse de laisser la prison lui voler son humanité. Une amitié inattendue va changer le cours de sa vie.'),
  title('godfather', 238, 'Le Parrain', 'Film', 1972, 9.2, 'Crime', '2 h 55', 7, 'À New York, Don Vito Corleone règne sur une puissante famille. Son fils Michael, d’abord éloigné des affaires, va peu à peu en prendre la tête.'),
  title('dark-knight', 155, 'The Dark Knight', 'Film', 2008, 9.0, 'Action', '2 h 32', 1, 'À Gotham, Batman affronte un adversaire qui veut plonger la ville dans le chaos et pousser chacun à révéler sa vraie nature.'),
  title('return-king', 122, 'Le Retour du roi', 'Film', 2003, 9.0, 'Fantastique', '3 h 21', 8, 'La Terre du Milieu se prépare à l’ultime bataille. Frodon et Sam poursuivent leur périlleuse route vers la Montagne du Destin.'),
  title('pulp-fiction', 680, 'Pulp Fiction', 'Film', 1994, 8.9, 'Crime', '2 h 34', 3, 'À Los Angeles, plusieurs destins se croisent dans une série d’histoires aussi imprévisibles que mémorables.'),
  title('inception', 27205, 'Inception', 'Film', 2010, 8.8, 'Science-fiction', '2 h 28', 0, 'Dom Cobb s’introduit dans les rêves pour y dérober des secrets. Cette fois, il doit accomplir l’impossible : implanter une idée.'),
  title('interstellar', 157336, 'Interstellar', 'Film', 2014, 8.7, 'Science-fiction', '2 h 49', 0, 'Alors que la Terre s’épuise, une équipe d’explorateurs franchit les limites de notre galaxie à la recherche d’un nouveau foyer.'),
  title('parasite', 496243, 'Parasite', 'Film', 2019, 8.5, 'Thriller', '2 h 12', 9, 'La famille de Ki-taek s’infiltre peu à peu dans le quotidien d’une riche famille. Une rencontre va faire basculer leur fragile équilibre.'),
  title('spirited-away', 129, 'Le Voyage de Chihiro', 'Film', 2001, 8.6, 'Animation', '2 h 05', 10, 'Perdue dans un monde peuplé d’esprits, Chihiro doit trouver le courage de sauver ses parents et de rentrer chez elle.'),
  title('breaking-bad', 1396, 'Breaking Bad', 'Série', 2008, 9.5, 'Crime', '5 saisons', 3, 'Un professeur de chimie devenu fabricant de méthamphétamine entraîne son ancien élève dans une spirale de décisions irréversibles.'),
  title('planet-earth', 68595, 'Planète Terre II', 'Série', 2016, 9.5, 'Documentaire', '6 épisodes', 5, 'Des jungles aux déserts, découvrez les paysages les plus extraordinaires de la planète et les animaux qui y vivent.'),
  title('band-of-brothers', 4613, 'Frères d’armes', 'Série', 2001, 9.4, 'Guerre', '10 épisodes', 11, 'Le parcours de la Easy Company, de son entraînement jusqu’à la fin de la Seconde Guerre mondiale en Europe.'),
  title('chernobyl', 87108, 'Chernobyl', 'Série', 2019, 9.3, 'Drame', '5 épisodes', 8, 'En 1986, des femmes et des hommes risquent leur vie pour limiter les conséquences de la catastrophe nucléaire de Tchernobyl.'),
  title('the-wire', 1438, 'Sur écoute', 'Série', 2002, 9.3, 'Crime', '5 saisons', 7, 'À Baltimore, policiers, habitants et responsables politiques se retrouvent pris dans les rouages d’un système complexe.'),
  title('game-of-thrones', 1399, 'Game of Thrones', 'Série', 2011, 9.2, 'Fantastique', '8 saisons', 4, 'Dans le royaume de Westeros, plusieurs familles rivalisent pour le pouvoir tandis qu’une menace oubliée se réveille au nord.'),
  title('frieren', 209867, 'Frieren', 'Animé', 2023, 9.3, 'Fantastique', '28 épisodes', 10, 'Après la grande aventure, l’elfe Frieren entame un nouveau voyage pour comprendre les liens et les souvenirs laissés par ses compagnons.'),
  title('fullmetal', 31911, 'Fullmetal Alchemist: Brotherhood', 'Animé', 2009, 9.1, 'Aventure', '64 épisodes', 9, 'Deux frères alchimistes parcourent le pays à la recherche de la pierre philosophale pour réparer une terrible erreur.'),
  title('attack-on-titan', 1429, 'L’Attaque des Titans', 'Animé', 2013, 9.1, 'Action', '4 saisons', 8, 'Derrière les murs qui protègent l’humanité, Eren et ses amis découvrent un monde plus vaste et plus dangereux qu’ils ne l’imaginaient.'),
  title('steins-gate', 42509, 'Steins;Gate', 'Animé', 2011, 9.0, 'Science-fiction', '24 épisodes', 0, 'Un groupe d’amis découvre un moyen d’envoyer des messages dans le passé et doit faire face aux conséquences de chaque changement.'),
  title('death-note', 13916, 'Death Note', 'Animé', 2006, 8.9, 'Thriller', '37 épisodes', 1, 'Un étudiant trouve un carnet aux pouvoirs terrifiants. Un mystérieux détective se lance alors sur ses traces.'),
  title('one-piece', 37854, 'One Piece', 'Animé', 1999, 9.0, 'Aventure', 'Série en cours', 5, 'Luffy et son équipage prennent la mer à la recherche du trésor ultime, au fil d’aventures et de rencontres inoubliables.'),
];

const views = [
  ['home', 'Pour toi', 'home'],
  ['Film', 'Films', 'film'],
  ['Série', 'Séries', 'tv'],
  ['Animé', 'Animés', 'spark'],
  ['Ma liste', 'Ma liste', 'bookmark'],
];
const moods = [
  { name: 'Épopées & légendes', genre: 'Fantastique', ids: ['return-king', 'game-of-thrones', 'frieren', 'interstellar'] },
  { name: 'Intrigues sous tension', genre: 'Thriller', ids: ['parasite', 'death-note', 'dark-knight', 'breaking-bad'] },
  { name: 'Mondes à explorer', genre: 'Animation', ids: ['spirited-away', 'frieren', 'fullmetal', 'one-piece'] },
  { name: 'Histoires vraies', genre: 'Drame', ids: ['chernobyl', 'band-of-brothers', 'planet-earth', 'shawshank'] },
];
const surfaceOptions = [
  { id: 'cinema', name: 'Cinéma', color: '#10100f' },
  { id: 'midnight', name: 'Minuit', color: '#0b111c' },
  { id: 'forest', name: 'Forêt', color: '#0b1510' },
  { id: 'plum', name: 'Prune', color: '#160f18' },
  { id: 'slate', name: 'Ardoise', color: '#10151a' },
];
const accentOptions = [
  { name: 'Corail', color: '#d66b48' },
  { name: 'Ambre', color: '#d59a3d' },
  { name: 'Sauge', color: '#739b79' },
  { name: 'Cobalt', color: '#6688bd' },
  { name: 'Prune', color: '#a374a8' },
];
const buttonOptions = [
  { name: 'Ivoire', color: '#e8e1d5' },
  { name: 'Corail vif', color: '#e37251' },
  { name: 'Sauge', color: '#83a68a' },
  { name: 'Bleu', color: '#7c9aca' },
  { name: 'Or', color: '#d9ac5e' },
];
const defaultPreferences = {
  density: 'comfortable', animations: true, ambient: true, surface: 'cinema',
  surfaceColor: '#10100f', accent: '#d66b48', buttonColor: '', vivid: false,
  posterShape: 'square', posterColumns: 6, radius: 5, headingStyle: 'serif',
};
function colorBrightness(hex) {
  const value = Number.parseInt((hex || '').replace('#', ''), 16);
  if (!Number.isFinite(value)) return 0;
  const red = (value >> 16) & 255, green = (value >> 8) & 255, blue = value & 255;
  return (red * .299 + green * .587 + blue * .114);
}
const tmdbGenres = {
  12: 'Aventure', 14: 'Fantastique', 16: 'Animation', 18: 'Drame', 27: 'Horreur',
  28: 'Action', 35: 'Comédie', 36: 'Histoire', 37: 'Western', 53: 'Thriller',
  80: 'Crime', 99: 'Documentaire', 878: 'Science-fiction', 9648: 'Mystère', 10749: 'Romance',
  10751: 'Famille', 10759: 'Action', 10762: 'Jeunesse', 10763: 'Actualités',
  10764: 'Télé-réalité', 10765: 'Science-fiction', 10766: 'Drame', 10767: 'Talk-show',
  10768: 'Guerre', 10770: 'Téléfilm',
};
function tmdbArtwork(path, size, fallback) {
  return typeof path === 'string' && /^\/[\w./-]+\.(?:jpg|jpeg|png|webp)$/i.test(path)
    ? `https://image.tmdb.org/t/p/${size}${path}` : fallback;
}
function fromTmdb(item, kind, index = 0) {
  const mediaKind = kind || (item.media_type === 'movie' ? 'Film'
    : item.genre_ids?.includes(16) && item.original_language === 'ja' ? 'Animé' : 'Série');
  const name = item.title || item.name || item.original_title || item.original_name || 'Titre sans nom';
  const posterFallback = image(artwork[index % artwork.length], 800);
  const backdropFallback = image(artwork[index % artwork.length], 1800);
  const genres = (item.genre_ids || []).map(id => tmdbGenres[id]).filter(Boolean);
  return {
    id: `tmdb-${item.media_type || kind}-${item.id}`,
    tmdbId: Number(item.id),
    name,
    kind: mediaKind,
    year: Number((item.release_date || item.first_air_date || '').slice(0, 4)) || '—',
    score: Number(item.vote_average) || 0,
    ratingSource: 'TMDb',
    genre: genres[0] || (mediaKind === 'Animé' ? 'Animation' : 'Découverte'),
    duration: mediaKind === 'Film' ? 'Long métrage' : mediaKind === 'Animé' ? 'Anime' : 'Série',
    poster: tmdbArtwork(item.poster_path, 'w500', posterFallback),
    backdrop: tmdbArtwork(item.backdrop_path, 'w1280', backdropFallback),
    description: item.overview || 'Aucun synopsis disponible pour le moment.',
  };
}

function Icon({ name, size = 18 }) {
  const props = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  const shapes = {
    home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></>,
    film: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 4v16M17 4v16M3 9h4m-4 6h4m10-6h4m-4 6h4" /></>,
    tv: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m8 2 4 3 4-3M8 15l3-3-3-3m5 6h3" /></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" /></>,
    bookmark: <><path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    play: <path d="m8 5 12 7-12 7z" fill="currentColor" stroke="none" />,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    alert: <><circle cx="12" cy="12" r="9" /><path d="M12 8v4m0 4h.01" /></>,
    message: <path d="M12 20.25c4.97 0 9-3.694 9-8.25s-4.03-8.25-9-8.25S3 7.444 3 12c0 2.104.859 4.023 2.273 5.48.432.447.74 1.04.586 1.641a4.483 4.483 0 0 1-.923 1.785A5.969 5.969 0 0 0 6 21c1.282 0 2.47-.402 3.445-1.087.81.22 1.668.337 2.555.337Z" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    left: <path d="m15 18-6-6 6-6" />,
    right: <path d="m9 18 6-6-6-6" />,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2v.2a2 2 0 1 1-4 0V19a1.7 1.7 0 0 0-2.8-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 12.2H3a2 2 0 1 1 0-4h.2A1.7 1.7 0 0 0 4.4 5.4l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 1.4v-.2a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 20.8 8h.2a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.4 3z" transform="translate(0 2) scale(.9)" /></>,
  };
  return <svg {...props}>{shapes[name]}</svg>;
}

function WindowBar() {
  const [maximized, setMaximized] = useState(false);
  useEffect(() => window.desktop?.onMaximized?.(setMaximized), []);
  if (!window.desktop?.isElectron) return null;
  return <div className="window-bar"><span className="window-brand"><i /> InterMovies</span><div className="window-actions">
    <button aria-label="Réduire" onClick={() => window.desktop.windowAction('minimize')}><span className="minimize-icon" /></button>
    <button aria-label={maximized ? 'Restaurer' : 'Agrandir'} onClick={() => window.desktop.windowAction('toggle-maximize')}><span className={maximized ? 'restore-icon' : 'maximize-icon'} /></button>
    <button aria-label="Fermer" className="window-close" onClick={() => window.desktop.windowAction('close')}><Icon name="close" size={14} /></button>
  </div></div>;
}

function Sidebar({ active, onNavigate, onSettings, query, setQuery, savedCount }) {
  const [expanded, setExpanded] = useState(false);
  return <aside className={`sidebar${expanded ? ' expanded' : ''}${query ? ' search-open' : ''}`} onMouseEnter={() => setExpanded(true)} onMouseLeave={() => setExpanded(false)}>
    <button className="side-logo" onClick={() => onNavigate('home')} aria-label="InterMovies, accueil"><span className="side-mark">i</span><span>InterMovies</span></button>
    <label className="side-search">
      <Icon name="search" size={17} />
      <input value={query} onChange={event => { setQuery(event.target.value); if (event.target.value) onNavigate('home', { keepQuery: true }); }} placeholder="Rechercher un titre" aria-label="Rechercher dans le catalogue" />
      {!query && <kbd>⌘ K</kbd>}
    </label>
    <div className="side-group"><span className="side-label">Explorer</span>{views.slice(0, 4).map(([id, label, icon]) =>
      <button key={id} className={`side-link${active === id ? ' active' : ''}`} onClick={() => onNavigate(id)} title={label}>
        <Icon name={icon} /><span>{label}</span>
      </button>)}</div>
    <div className="side-group side-collection"><span className="side-label">Collection</span>
      <button className={`side-link${active === 'Ma liste' ? ' active' : ''}`} onClick={() => onNavigate('Ma liste')} title="Ma liste">
        <Icon name="bookmark" /><span>Ma liste</span>{savedCount > 0 && <em>{savedCount}</em>}
      </button>
      <button className={`side-link${active === 'Watch Party' ? ' active' : ''}`} onClick={() => onNavigate('Watch Party')} title="Watch Party">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
        <span>Watch Party</span>
      </button>
    </div>
    <div className="side-bottom"><button className="side-link" title="Paramètres" onClick={onSettings}><Icon name="settings" /><span>Paramètres</span></button><span className="side-note">InterMovies · édition cinéma</span></div>
  </aside>;
}

function MovieCard({ item, rank, saved, onOpen, onPlay, onToggleSave }) {
  const [loaded, setLoaded] = useState(false);
  return <article className={`movie-card${rank ? ' is-ranked' : ''}`} onClick={() => onOpen(item)}>
    {rank && <span className="rank-number">{rank}</span>}
    <div className={`poster-wrap${loaded ? ' loaded' : ''}`}>
      <img className="poster" src={item.poster} alt="" loading="lazy" onLoad={() => setLoaded(true)} onError={event => { event.currentTarget.style.display = 'none'; setLoaded(true); }} />
      <div className="poster-shade" />
      <span className="poster-kind">{item.kind}</span>
      <div className="poster-buttons">
        <button className="mini-play" aria-label={`Regarder ${item.name}`} onClick={event => { event.stopPropagation(); onPlay(item); }}><Icon name="play" size={14} /></button>
        <button className={`mini-action${saved ? ' is-saved' : ''}`} aria-label={saved ? 'Retirer de ma liste' : 'Ajouter à ma liste'} onClick={event => { event.stopPropagation(); onToggleSave(item); }}><Icon name={saved ? 'check' : 'plus'} size={15} /></button>
      </div>
    </div>
    <div className="movie-card-info"><strong>{item.name}</strong><div><span className="imdb-rating"><b>★</b> {item.score.toFixed(1)}</span><span className="rating-source">{item.ratingSource || 'IMDb'}</span><span>{item.year}</span><span className="card-genre">{item.genre}</span></div></div>
  </article>;
}

function Shelf({ section, saved, onOpen, onPlay, onToggleSave, index }) {
  const track = useRef(null);
  const slide = direction => track.current?.scrollBy({ left: track.current.clientWidth * direction * .82, behavior: 'smooth' });
  const items = section.items || section.ids.map(id => catalog.find(entry => entry.id === id)).filter(Boolean);
  if (!items.length) return null;
  return <section className="movie-shelf" style={{ '--shelf-index': index }}>
    <header className="shelf-head"><div><span className="eyebrow">{section.kicker}</span><h2>{section.title}</h2></div>
      <div className="shelf-controls"><button onClick={() => slide(-1)} aria-label="Défiler à gauche"><Icon name="left" /></button><button onClick={() => slide(1)} aria-label="Défiler à droite"><Icon name="right" /></button></div>
    </header>
    <div className="movie-track" ref={track}>{items.map((item, i) => <MovieCard key={`${section.title}-${item.id}`} item={item} rank={section.ranked ? i + 1 : null} saved={saved.includes(item.id)} onOpen={onOpen} onPlay={onPlay} onToggleSave={onToggleSave} />)}</div>
  </section>;
}

function MoodCard({ mood, onClick }) {
  const covers = mood.ids.map(id => catalog.find(item => item.id === id)).filter(Boolean);
  return <button className="mood-card" onClick={onClick}>
    <div className="mood-mosaic">{covers.map(item => <img src={item.poster} alt="" key={item.id} loading="lazy" />)}</div>
    <div className="mood-overlay" /><span className="mood-label">{mood.name}</span><span className="mood-sub">{mood.genre} · {covers.length} univers</span>
    <span className="mood-play"><Icon name="play" size={17} /></span>
  </button>;
}

function PreferenceSwitch({ checked, onChange, label }) {
  return <button type="button" className={`preference-switch${checked ? ' on' : ''}`} role="switch" aria-label={label} aria-checked={checked} onClick={() => onChange(!checked)}>
    <span className="switch-slider"><span className="switch-circle"><Icon name="close" size={7} /><Icon name="check" size={10} /></span></span>
  </button>;
}

function ColorChoices({ options, value, onChange, customValue, onCustom, lead }) {
  return <div className="settings-colors">
    {lead}
    {options.map(option => <button key={option.id || option.color} type="button"
      className={`settings-color${value === (option.id || option.color) ? ' selected' : ''}`}
      style={{ '--swatch': option.color }} title={option.name} aria-label={option.name}
      onClick={() => onChange(option.id || option.color)} />)}
    <label className={`settings-color custom${value === 'custom' ? ' selected' : ''}`} style={{ '--swatch': customValue }} title="Choisir une couleur" aria-label="Choisir une couleur personnalisée">
      <input type="color" value={customValue} onChange={event => onCustom(event.target.value)} />
      <span>+</span>
    </label>
  </div>;
}

function SettingsModal({ onClose, preferences, onPreferencesChange, tmdbConfigured, tmdbBusy, tmdbMessage, catalogCount, onSync }) {
  const [tab, setTab] = useState('appearance');
  const [message, setMessage] = useState('');
  const [syncError, setSyncError] = useState('');
  const [surfaceError, setSurfaceError] = useState('');
  const isElectron = Boolean(window.desktop?.tmdbStatus);

  useEffect(() => {
    const handleKey = event => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', handleKey);
    document.body.classList.add('modal-open');
    return () => { window.removeEventListener('keydown', handleKey); document.body.classList.remove('modal-open'); };
  }, [onClose]);

  const change = (name, value) => onPreferencesChange(current => ({ ...current, [name]: value }));
  const chooseSurface = value => { setSurfaceError(''); change('surface', value); };
  const chooseCustomSurface = value => {
    if (colorBrightness(value) > 85) {
      setSurfaceError('Choisissez une teinte sombre pour conserver le contraste du texte.');
      return;
    }
    setSurfaceError('');
    onPreferencesChange(current => ({ ...current, surface: 'custom', surfaceColor: value }));
  };

  return <div className="settings-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="settings-window" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <aside className="settings-nav">
        <h2 id="settings-title">Paramètres</h2>
        <span className="settings-nav-caption">PERSONNALISATION</span>
        <button className={tab === 'appearance' ? 'selected' : ''} onClick={() => setTab('appearance')}><Icon name="spark" size={16} /> Apparence</button>
        <button className={tab === 'catalog' ? 'selected' : ''} onClick={() => setTab('catalog')}><Icon name="film" size={16} /> Catalogue & TMDB</button>
        <button className={tab === 'about' ? 'selected' : ''} onClick={() => setTab('about')}><Icon name="info" size={16} /> À propos</button>
        <span className="settings-version">InterMovies · édition cinéma</span>
      </aside>
      <section className="settings-content">
        <header className="settings-header"><div><span className="eyebrow">Préférences de l’application</span><h3>{tab === 'appearance' ? 'Apparence' : tab === 'catalog' ? 'Catalogue & TMDB' : 'À propos'}</h3></div>
          <button className="settings-close" onClick={onClose} aria-label="Fermer"><Icon name="close" size={16} /></button>
        </header>
        {tab === 'appearance' && <div className="settings-body">
          <div className="settings-subheading">Palette de l’application</div>
          <div className="settings-row palette-row"><div><strong>Surface</strong><p>Fond général et panneaux.</p></div>
            <ColorChoices options={surfaceOptions} value={preferences.surface} onChange={chooseSurface}
              customValue={preferences.surfaceColor || '#10100f'} onCustom={chooseCustomSurface} />
          </div>
          <div className="settings-row palette-row"><div><strong>Couleur d’accent</strong><p>Navigation, sélections et repères.</p></div>
            <ColorChoices options={accentOptions} value={preferences.accent} onChange={value => change('accent', value)}
              customValue={preferences.accent} onCustom={value => change('accent', value)} />
          </div>
          <div className="settings-row palette-row"><div><strong>Couleur des boutons</strong><p>Actions principales et lecture.</p></div>
            <ColorChoices options={buttonOptions} value={preferences.buttonColor} onChange={value => change('buttonColor', value)}
              customValue={preferences.buttonColor || preferences.accent} onCustom={value => change('buttonColor', value)}
              lead={<button type="button" className={`settings-accent-choice${!preferences.buttonColor ? ' selected' : ''}`} onClick={() => change('buttonColor', '')}>Accent</button>} />
          </div>
          {surfaceError && <p className="settings-warning surface-warning">{surfaceError}</p>}
          <div className="settings-subheading">Détails d’affichage</div>
          <div className="settings-row"><div><strong>Densité du catalogue</strong><p>Nombre d’affiches visibles dans les carrousels.</p></div>
            <select value={preferences.density} onChange={event => change('density', event.target.value)} aria-label="Densité du catalogue"><option value="comfortable">Confortable</option><option value="compact">Compacte</option></select>
          </div>
          <div className="settings-row"><div><strong>Format des affiches</strong><p>Proportions des couvertures dans les rangées.</p></div>
            <div className="settings-segment">{[['square','Carré'],['landscape','Paysage'],['portrait','Affiche']].map(([value,label]) =>
              <button key={value} className={preferences.posterShape === value ? 'selected' : ''} onClick={() => change('posterShape', value)}>{label}</button>)}</div>
          </div>
          <div className="settings-row"><div><strong>Taille des affiches</strong><p>{preferences.posterColumns} affiches par rangée sur grand écran.</p></div>
            <input className="settings-range" type="range" min="4" max="7" step="1" value={preferences.posterColumns} aria-label="Taille des affiches" onChange={event => change('posterColumns', Number(event.target.value))} />
          </div>
          <div className="settings-row"><div><strong>Arrondi des cartes</strong><p>{preferences.radius} px · coins des affiches et des panneaux.</p></div>
            <input className="settings-range" type="range" min="0" max="12" step="1" value={preferences.radius} aria-label="Arrondi des cartes" onChange={event => change('radius', Number(event.target.value))} />
          </div>
          <div className="settings-row"><div><strong>Style des titres</strong><p>Choisissez une signature éditoriale.</p></div>
            <div className="settings-segment"><button className={preferences.headingStyle === 'serif' ? 'selected' : ''} onClick={() => change('headingStyle', 'serif')}>Sérif</button><button className={preferences.headingStyle === 'sans' ? 'selected' : ''} onClick={() => change('headingStyle', 'sans')}>Sans</button></div>
          </div>
          <div className="settings-subheading">Ambiance & mouvement</div>
          <div className="settings-row"><div><strong>Couleurs vives</strong><p>Renforce la saturation des images et des accents.</p></div>
            <PreferenceSwitch label="Couleurs vives" checked={preferences.vivid} onChange={value => change('vivid', value)} />
          </div>
          <div className="settings-row"><div><strong>Animations fluides</strong><p>Transitions et apparitions des collections.</p></div>
            <PreferenceSwitch label="Activer les animations" checked={preferences.animations} onChange={value => change('animations', value)} />
          </div>
          <div className="settings-row"><div><strong>Ambiance cinéma</strong><p>Conserve les visuels et halos d’arrière-plan.</p></div>
            <PreferenceSwitch label="Activer les visuels d’ambiance" checked={preferences.ambient} onChange={value => change('ambient', value)} />
          </div>
        </div>}
        {tab === 'catalog' && <div className="settings-body">
          <div className="tmdb-heading"><span className="tmdb-mark">TMDB</span><div><strong>The Movie Database</strong><p>Affiches, bannières, titres et tendances en français.</p></div>
            <span className={`connection-state${tmdbConfigured ? ' connected' : ''}`}><i />{tmdbConfigured ? 'Connecté' : 'Non configuré'}</span>
          </div>
          <div className="tmdb-form">
            <p className="settings-help">Les identifiants TMDB sont fournis avec cette édition et ne peuvent pas être saisis ni modifiés ici.</p>
            <p className="settings-warning">Toute personne ayant accès à l’application distribuée peut extraire son jeton TMDB.</p>
            <p className="settings-help">Pour le développement, les variables Electron <code>INTERMOVIES_TMDB_ACCESS_TOKEN</code> ou <code>INTERMOVIES_TMDB_API_KEY</code> peuvent remplacer la configuration locale.</p>
            {!isElectron && <p className="settings-warning">La connexion TMDB est disponible uniquement dans l’application Electron.</p>}
            {!tmdbConfigured && isElectron && <p className="settings-warning">Les identifiants TMDB de l’application ne sont pas configurés. Le catalogue de démonstration reste disponible.</p>}
            {(syncError || tmdbMessage) && <p className="settings-error">{syncError || tmdbMessage}</p>}
            {message && <p className="settings-success">{message}</p>}
            <div className="tmdb-actions">
              {tmdbConfigured && <button className="settings-secondary" type="button" disabled={tmdbBusy} onClick={() => {
                setSyncError('');
                setMessage('');
                onSync().then(() => setMessage('Catalogue TMDB actualisé.')).catch(reason => setSyncError(reason.message || 'Impossible d’actualiser le catalogue TMDB.'));
              }}>{tmdbBusy ? 'Actualisation…' : 'Actualiser'}</button>}
            </div>
          </div>
        </div>}
        {tab === 'about' && <div className="settings-body settings-about">
          <span className="about-logo"><i /> InterMovies</span><p>Une bibliothèque cinéma inspirée de l’expérience InterMusic : films, séries et animation réunis dans une interface à explorer.</p>
          <div className="about-facts"><span>Catalogue chargé</span><b>{catalogCount} titres {tmdbConfigured ? 'TMDB' : 'de démonstration'}</b><span>Sources des visuels</span><b>{tmdbConfigured ? 'The Movie Database' : 'Unsplash'}</b><span>Lecture vidéo</span><b>Purstream · HLS.js</b></div>
        </div>}
      </section>
    </div>
  </div>;
}

function formatRuntime(minutes) {
  if (!minutes || !Number.isFinite(minutes)) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}` : `${m} min`;
}

function initialsOf(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() || '')
    .join('') || '?';
}

function Details({ item, saved, onClose, onPlay, onToggleSave }) {
  const [details, setDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [seasonEpisodes, setSeasonEpisodes] = useState([]);
  const [loadingSeason, setLoadingSeason] = useState(false);
  const isElectron = Boolean(window.desktop?.isElectron);
  const isSeries = item?.kind !== 'Film';

  useEffect(() => {
    const handleKey = event => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', handleKey);
    document.body.classList.add('modal-open');
    return () => { document.removeEventListener('keydown', handleKey); document.body.classList.remove('modal-open'); };
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    setDetails(null);
    if (!item?.tmdbId || !window.desktop?.tmdbDetails) return undefined;
    const mediaType = item.kind === 'Film' ? 'movie' : 'tv';
    setLoadingDetails(true);
    window.desktop.tmdbDetails(item.tmdbId, mediaType)
      .then(result => {
        if (!cancelled && result) {
          setDetails(result);
          if (result.seasons?.length) {
            setSelectedSeason(result.seasons[0].seasonNumber);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingDetails(false);
      });
    return () => { cancelled = true; };
  }, [item]);

  useEffect(() => {
    let cancelled = false;
    setSeasonEpisodes([]);
    if (!isSeries || !item?.tmdbId || !selectedSeason || !window.desktop?.tmdbSeason) return undefined;
    setLoadingSeason(true);
    window.desktop.tmdbSeason(item.tmdbId, selectedSeason)
      .then(eps => {
        if (!cancelled) setSeasonEpisodes(eps || []);
      })
      .catch(() => {
        if (!cancelled) setSeasonEpisodes([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSeason(false);
      });
    return () => { cancelled = true; };
  }, [isSeries, item?.tmdbId, selectedSeason]);

  const synopsis = details?.overview || item.description;
  const genresList = details?.genres?.length ? details.genres : [item.genre].filter(Boolean);
  const durationLabel = details?.runtime
    ? formatRuntime(details.runtime)
    : (details?.numberOfSeasons ? `${details.numberOfSeasons} saison${details.numberOfSeasons > 1 ? 's' : ''}` : item.duration);
  const cast = details?.cast || [];
  const reviews = details?.reviews || [];
  const directors = details?.directors || [];

  return (
    <div className={`detail-page${isElectron ? ' in-electron' : ''}`} role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <div className="detail-page-scroll">
        <div className="detail-page-hero" style={{ backgroundImage: `url("${item.backdrop}")` }}>
          <div className="detail-page-hero-shade" />
          <div className="detail-page-topbar">
            <button type="button" className="player-back" onClick={onClose}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
              Retour au catalogue
            </button>
          </div>

          <div className="detail-page-hero-inner">
            <img className="detail-page-poster" src={item.poster} alt={item.name} />
            <div className="detail-page-intro">
              <span className="eyebrow">{item.kind} · {item.year}</span>
              <h1 id="detail-title">{item.name}</h1>
              {details?.tagline && <p className="detail-page-tagline">« {details.tagline} »</p>}

              <div className="detail-page-badges">
                <span className="detail-rating">
                  <b>{item.ratingSource || 'TMDb'}</b> <strong>★ {item.score.toFixed(1)}</strong> / 10
                  {details?.voteCount ? <small> ({details.voteCount.toLocaleString('fr-FR')} votes)</small> : null}
                </span>
                {durationLabel && <span className="detail-page-pill">{durationLabel}</span>}
                {genresList.map(g => <span key={g} className="detail-page-pill">{g}</span>)}
              </div>

              {directors.length > 0 && (
                <div className="detail-page-director">
                  <span>Réalisation :</span> <strong>{directors.join(', ')}</strong>
                </div>
              )}

              <p className="detail-page-synopsis">{synopsis}</p>

              <div className="detail-page-cta">
                <button type="button" className="accent-button" onClick={() => { onClose(); onPlay(item); }}>
                  <Icon name="play" size={16} /> Regarder
                </button>
                <button type="button" className={`save-button${saved ? ' saved' : ''}`} onClick={() => onToggleSave(item)}>
                  <Icon name={saved ? 'check' : 'plus'} /> {saved ? 'Dans ma liste' : 'Ajouter à ma liste'}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="detail-page-content">
          {loadingDetails && (
            <div className="detail-page-loading">
              <div className="player-spinner" />
              <span>Chargement du casting et des avis…</span>
            </div>
          )}

          {isSeries && (details?.seasons?.length > 0) && (
            <section className="detail-section">
              <div className="detail-section-head detail-episodes-head">
                <div>
                  <span className="eyebrow">Épisodes</span>
                  <h2>Saisons & Épisodes</h2>
                </div>
                <div className="season-pills">
                  {details.seasons.map(season => (
                    <button
                      key={season.seasonNumber}
                      type="button"
                      className={`season-pill${selectedSeason === season.seasonNumber ? ' active' : ''}`}
                      onClick={() => setSelectedSeason(season.seasonNumber)}
                    >
                      {season.name}
                    </button>
                  ))}
                </div>
              </div>

              {loadingSeason ? (
                <div className="detail-page-loading">
                  <div className="player-spinner" />
                  <span>Chargement des épisodes…</span>
                </div>
              ) : (
                <div className="episodes-grid">
                  {seasonEpisodes.map(ep => (
                    <button
                      key={ep.id}
                      type="button"
                      className="episode-card"
                      onClick={() => {
                        onClose();
                        onPlay({ ...item, initialEpisode: ep.code });
                      }}
                    >
                      <div className="episode-thumb">
                        <img src={ep.still || item.backdrop} alt={ep.name} loading="lazy" />
                        <span className="episode-code">{ep.code}</span>
                        <span className="episode-play-badge" aria-hidden="true">
                          <Icon name="play" size={16} />
                        </span>
                      </div>
                      <div className="episode-info">
                        <div className="episode-title-row">
                          <strong>{ep.episodeNumber}. {ep.name}</strong>
                          {ep.runtime && <span>{ep.runtime} min</span>}
                        </div>
                        {ep.overview && <p>{ep.overview}</p>}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {cast.length > 0 && (
            <section className="detail-section">
              <div className="detail-section-head">
                <span className="eyebrow">Distribution</span>
                <h2>Acteurs principaux</h2>
              </div>
              <div className="cast-grid">
                {cast.map(person => (
                  <article key={person.id} className="cast-card">
                    <div className="cast-photo-wrap">
                      {person.photo ? (
                        <img src={person.photo} alt={person.name} loading="lazy" />
                      ) : (
                        <div className="cast-photo-fallback">{initialsOf(person.name)}</div>
                      )}
                    </div>
                    <div className="cast-info">
                      <strong>{person.name}</strong>
                      <span>{person.character || 'Distribution'}</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          <section className="detail-section">
            <div className="detail-section-head">
              <span className="eyebrow">Communauté</span>
              <h2>Avis des spectateurs</h2>
            </div>
            {reviews.length > 0 ? (
              <div className="reviews-grid">
                {reviews.map(review => (
                  <article key={review.id} className="review-card">
                    <header className="review-head">
                      <div className="review-author">
                        {review.avatar ? (
                          <img className="review-avatar" src={review.avatar} alt={review.author} loading="lazy" />
                        ) : (
                          <div className="review-avatar review-avatar-fallback">{initialsOf(review.author)}</div>
                        )}
                        <div>
                          <strong>{review.author}</strong>
                          {review.createdAt && (
                            <span>{new Date(review.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                          )}
                        </div>
                      </div>
                      {review.rating !== null && (
                        <span className="review-score">★ {review.rating.toFixed(1)}</span>
                      )}
                    </header>
                    <p className="review-body">
                      {review.content.length > 420 ? `${review.content.slice(0, 420).trim()}…` : review.content}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              !loadingDetails && (
                <p className="detail-empty-note">Aucun avis spectateur disponible pour ce titre sur TMDB pour le moment.</p>
              )
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';
}
function today() {
  return new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

export default function FilmApp() {
  const [active, setActive] = useState('home');
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('Tout');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saved, setSaved] = useState(() => {
    try { return JSON.parse(localStorage.getItem('intermovies-watchlist-v2') || '[]'); } catch { return []; }
  });
  const [preferences, setPreferences] = useState(() => {
    try { return { ...defaultPreferences, ...JSON.parse(localStorage.getItem('intermovies-preferences') || '{}') }; }
    catch { return defaultPreferences; }
  });
  const [tmdbItems, setTmdbItems] = useState([]);
  const [tmdbConfigured, setTmdbConfigured] = useState(false);
  const [tmdbBusy, setTmdbBusy] = useState(false);
  const [tmdbMessage, setTmdbMessage] = useState('');
  const [remoteSearch, setRemoteSearch] = useState([]);
  const [selected, setSelected] = useState(null);
  const [player, setPlayer] = useState(null);
  const [username, setUsername] = useState('');
  const [activeStudio, setActiveStudio] = useState(null);
  const [hoveredStudio, setHoveredStudio] = useState(null);
  const [studioItems, setStudioItems] = useState([]);
  const [studioLoading, setStudioLoading] = useState(false);
  const [wpCodeInput, setWpCodeInput] = useState('');
  const [wpJoining, setWpJoining] = useState(false);
  const [toast, setToast] = useState('');
  const [toastClosing, setToastClosing] = useState(false);
  const toastTimer = useRef(null);
  const toastExitTimer = useRef(null);
  useEffect(() => { localStorage.setItem('intermovies-watchlist-v2', JSON.stringify(saved)); }, [saved]);
  useEffect(() => {
    localStorage.setItem('intermovies-preferences', JSON.stringify(preferences));
    const root = document.documentElement;
    const surface = preferences.surface === 'custom'
      ? preferences.surfaceColor
      : (surfaceOptions.find(option => option.id === preferences.surface)?.color || surfaceOptions[0].color);
    const buttonColor = preferences.buttonColor || preferences.accent;
    root.style.setProperty('--bg', surface);
    root.style.setProperty('--surface', `color-mix(in srgb, ${surface} 90%, white)`);
    root.style.setProperty('--surface-raised', `color-mix(in srgb, ${surface} 82%, white)`);
    root.style.setProperty('--sidebar-bg', `color-mix(in srgb, ${surface} 94%, white)`);
    root.style.setProperty('--accent', preferences.accent);
    root.style.setProperty('--button-accent', buttonColor);
    root.style.setProperty('--button-foreground', colorBrightness(buttonColor) > 155 ? '#181715' : '#fffaf4');
    root.style.setProperty('--poster-columns', String(preferences.posterColumns));
    root.style.setProperty('--poster-card-width', `calc((100% - ${(preferences.posterColumns - 1) * 10}px) / ${preferences.posterColumns})`);
    root.style.setProperty('--library-columns', String(Math.min(preferences.posterColumns, 5)));
    root.style.setProperty('--poster-aspect', { square: '1 / 1', landscape: '4 / 3', portrait: '2 / 3' }[preferences.posterShape] || '1 / 1');
    root.style.setProperty('--poster-radius', `${preferences.radius}px`);
    root.style.setProperty('--display-font', preferences.headingStyle === 'sans'
      ? 'Inter, "Helvetica Neue", Arial, sans-serif'
      : 'Georgia, "Times New Roman", serif');
    root.classList.toggle('compact-catalog', preferences.density === 'compact');
    root.classList.toggle('quiet-motion', !preferences.animations);
    root.classList.toggle('no-ambient', !preferences.ambient);
    root.classList.toggle('vivid-catalog', preferences.vivid);
  }, [preferences]);
  useEffect(() => () => {
    clearTimeout(toastTimer.current);
    clearTimeout(toastExitTimer.current);
  }, []);

  const catalogueItems = tmdbItems.length ? tmdbItems : catalog;
  const loadTmdb = async () => {
    if (!window.desktop?.tmdbCatalog) throw new Error('La connexion TMDB est disponible dans l’application Electron.');
    setTmdbBusy(true);
    setTmdbMessage('');
    try {
      const result = await window.desktop.tmdbCatalog();
      const entries = [
        ...(result.movies || []).map((item, index) => fromTmdb({ ...item, media_type: 'movie' }, 'Film', index)),
        ...(result.shows || []).map((item, index) => fromTmdb({ ...item, media_type: 'tv' }, 'Série', index + 10)),
        ...(result.anime || []).map((item, index) => fromTmdb({ ...item, media_type: 'tv' }, 'Animé', index + 20)),
      ];
      if (!entries.length) throw new Error('TMDB n’a renvoyé aucun titre pour le moment.');
      setTmdbItems(entries);
      setTmdbConfigured(true);
      return entries;
    } catch (error) {
      setTmdbMessage(error.message || 'Impossible de charger le catalogue TMDB.');
      if (!settingsOpen) notify('Connexion TMDB échouée', 'error', error.message || 'Le catalogue n’a pas pu être actualisé.');
      throw error;
    } finally {
      setTmdbBusy(false);
    }
  };
  useEffect(() => {
    let activeEffect = true;
    const checkTmdbConfiguration = async () => {
      if (!window.desktop?.tmdbStatus) return;
      try {
        const status = await window.desktop.tmdbStatus();
        if (!activeEffect) return;
        setTmdbConfigured(status.configured);
        if (status.configured) await loadTmdb();
      } catch (error) {
        if (activeEffect) setTmdbMessage(error.message || 'Connexion TMDB indisponible.');
      }
    };
    checkTmdbConfiguration();
    if (window.desktop?.getUsername) {
      window.desktop.getUsername().then(name => {
        if (activeEffect && name) setUsername(name);
      }).catch(() => {});
    }
    return () => { activeEffect = false; };
  }, []);

  useEffect(() => {
    if (!tmdbConfigured || query.trim().length < 2 || !window.desktop?.tmdbSearch) {
      setRemoteSearch([]);
      return undefined;
    }
    let cancelled = false;
    const timeout = setTimeout(() => {
      window.desktop.tmdbSearch(query.trim()).then(results => {
        if (!cancelled) setRemoteSearch(results.map((item, index) => fromTmdb(item, undefined, index)));
      }).catch(error => {
        if (!cancelled) setTmdbMessage(error.message || 'La recherche TMDB a échoué.');
      });
    }, 350);
    return () => { cancelled = true; clearTimeout(timeout); };
  }, [query, tmdbConfigured]);

  const featured = catalogueItems.find(item => item.id === 'interstellar') || [...catalogueItems].sort((a, b) => b.score - a.score)[0];
  const filtered = useMemo(() => (query.trim().length > 1 && remoteSearch.length ? remoteSearch : catalogueItems).filter(item => {
    const typeMatch = active === 'home' || active === 'Ma liste'
      || (active === 'Film' && item.kind === 'Film')
      || (active === 'Série' && item.kind === 'Série')
      || (active === 'Animé' && item.kind === 'Animé');
    return typeMatch && (active !== 'Ma liste' || saved.includes(item.id))
      && (genre === 'Tout' || item.genre === genre)
      && `${item.name} ${item.kind} ${item.genre} ${item.year}`.toLowerCase().includes(query.trim().toLowerCase());
  }), [active, catalogueItems, genre, query, remoteSearch, saved]);

  const dismissToast = () => {
    clearTimeout(toastTimer.current);
    setToastClosing(true);
    clearTimeout(toastExitTimer.current);
    toastExitTimer.current = setTimeout(() => {
      setToast(null);
      setToastClosing(false);
    }, 240);
  };
  const notify = (title, type = 'info', description = '') => {
    clearTimeout(toastTimer.current);
    clearTimeout(toastExitTimer.current);
    setToastClosing(false);
    setToast({ title, type, description });
    toastTimer.current = setTimeout(dismissToast, 3400);
  };
  const toggleSaved = item => {
    const exists = saved.includes(item.id);
    setSaved(current => exists ? current.filter(id => id !== item.id) : [...current, item.id]);
    notify(exists ? 'Retiré de Ma liste' : 'Ajouté à Ma liste', exists ? 'info' : 'success', item.name);
  };
  const navigate = (view, { keepQuery = false } = {}) => { setActive(view); setGenre('Tout'); setActiveStudio(null); setStudioItems([]); if (view === 'home' && !keepQuery) setQuery(''); };

  const studios = [
    { id: 'marvel', name: 'Marvel', subtitle: 'Univers cinématographique Marvel', color: '#E62429', bg: '#E62429', logo: 'https://image.tmdb.org/t/p/w500/mIkZDuulwMPzESbzF9lg3rD8CcO.png', invertLogo: false },
    { id: 'dc', name: 'DC', subtitle: 'Super-héros & légendes DC Comics', color: '#0476F2', bg: '#0476F2', logo: 'https://image.tmdb.org/t/p/w500/2Tc1P3Ac8M479naPp1kYT3izLS5.png', invertLogo: true },
    { id: 'netflix', name: 'Netflix', subtitle: 'Séries & films originaux Netflix', color: '#E50914', bg: '#050505', logo: 'https://image.tmdb.org/t/p/w500/wwemzKWzjKYJFfCeiB57q3r4Bcm.png', invertLogo: false },
    { id: 'prime', name: 'Prime Video', subtitle: 'Amazon Originals & exclusivités', color: '#00A8E1', bg: '#1B2530', logo: 'https://image.tmdb.org/t/p/w500/w7HfLNm9CWwRmAMU58udl2L7We7.png', invertLogo: false },
    { id: 'starwars', name: 'Star Wars', subtitle: 'Lucasfilm · Une galaxie lointaine', color: '#FFE81F', bg: '#13131F', logo: 'https://image.tmdb.org/t/p/w500/tlVSws0RvvtPBwViUyOFAO0vcQS.png', invertLogo: true },
    { id: 'disney', name: 'Disney+', subtitle: 'Disney · Pixar · Grands classiques', color: '#1A73E8', bg: '#0E1B3A', logo: 'https://image.tmdb.org/t/p/w500/1edZOYAfoyZyZ3rklNSiUpXX30Q.png', invertLogo: true },
  ];

  const renderStudioLogo = id => {
    const studio = studios.find(s => s.id === id);
    if (!studio) return null;
    return (
      <img
        src={studio.logo}
        alt={studio.name}
        className={`studio-img-logo${studio.invertLogo ? ' invert' : ''}`}
        loading="lazy"
      />
    );
  };

  const openStudio = async studio => {
    setActiveStudio(studio);
    setStudioItems([]);
    if (!window.desktop?.tmdbStudio) return;
    setStudioLoading(true);
    try {
      const res = await window.desktop.tmdbStudio(studio.id);
      const list = [
        ...(res.movies || []).map((item, idx) => fromTmdb({ ...item, media_type: 'movie' }, 'Film', idx)),
        ...(res.shows || []).map((item, idx) => fromTmdb({ ...item, media_type: 'tv' }, 'Série', idx + 20)),
      ];
      setStudioItems(list);
    } catch {
      setStudioItems([]);
    } finally {
      setStudioLoading(false);
    }
  };
  let visibleSections;
  if (active === 'Film') {
    const orderByScore = items => [...items].sort((a, b) => b.score - a.score);
    const orderByYear = items => [...items].sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0) || b.score - a.score);
    if (query || genre !== 'Tout') {
      visibleSections = [{ title: 'Films sélectionnés', kicker: `${filtered.length} films`, items: orderByScore(filtered), ranked: false }];
    } else {
      visibleSections = [
        { title: 'Films sélectionnés', kicker: 'Cinéma · Tendances', items: orderByScore(filtered).slice(0, 12), ranked: true },
        { title: 'Sorties récentes', kicker: 'Nouveautés', items: orderByYear(filtered).slice(0, 14) },
        { title: 'Action & Aventure', kicker: 'Grand spectacle', items: orderByScore(filtered.filter(item => ['Action', 'Aventure', 'Guerre', 'Western'].includes(item.genre))) },
        { title: 'Science-fiction & Fantastique', kicker: 'Autres mondes', items: orderByScore(filtered.filter(item => ['Science-fiction', 'Fantastique'].includes(item.genre))) },
        { title: 'Drames & Thrillers', kicker: 'Tension & émotion', items: orderByScore(filtered.filter(item => ['Drame', 'Thriller', 'Policier', 'Mystère', 'Horreur'].includes(item.genre))) },
        { title: 'Animation & Comédie', kicker: 'Pour tous', items: orderByScore(filtered.filter(item => ['Animation', 'Comédie', 'Famille', 'Romance'].includes(item.genre))) },
        { title: 'Tout le catalogue films', kicker: `${filtered.length} titres`, items: filtered },
      ].filter(section => section.items.length);
    }
  }
  else if (active === 'Série') {
    const orderByScore = items => [...items].sort((a, b) => b.score - a.score);
    const orderByYear = items => [...items].sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0) || b.score - a.score);
    if (query || genre !== 'Tout') {
      visibleSections = [{ title: 'Séries sélectionnées', kicker: `${filtered.length} séries`, items: orderByScore(filtered), ranked: false }];
    } else {
      visibleSections = [
        { title: 'Séries sélectionnées', kicker: 'À suivre · Tendances', items: orderByScore(filtered).slice(0, 12), ranked: true },
        { title: 'Nouveautés & en cours', kicker: 'Sorties récentes', items: orderByYear(filtered).slice(0, 14) },
        { title: 'Drames & Crime', kicker: 'Intrigues intenses', items: orderByScore(filtered.filter(item => ['Drame', 'Crime', 'Policier', 'Mystère', 'Thriller'].includes(item.genre))) },
        { title: 'Science-fiction & Action', kicker: 'Grands univers', items: orderByScore(filtered.filter(item => ['Science-fiction', 'Action', 'Aventure', 'Fantastique'].includes(item.genre))) },
        { title: 'Comédie & Animation', kicker: 'Détente', items: orderByScore(filtered.filter(item => ['Comédie', 'Animation', 'Famille', 'Romance'].includes(item.genre))) },
        { title: 'Tout le catalogue séries', kicker: `${filtered.length} titres`, items: filtered },
      ].filter(section => section.items.length);
    }
  }
  else if (active === 'Animé') visibleSections = [{ title: 'Anime sélectionnés', kicker: 'Animation japonaise', items: [...filtered].sort((a, b) => b.score - a.score), ranked: true }];
  else if (active === 'home' && (query || genre !== 'Tout')) visibleSections = [{ title: 'Résultats du catalogue', kicker: `${filtered.length} titres`, items: [...filtered].sort((a, b) => b.score - a.score), ranked: false }];
  else {
    const orderByScore = items => [...items].sort((a, b) => b.score - a.score);
    visibleSections = [
      { title: 'Les mieux notés', kicker: tmdbItems.length ? 'Tendances TMDB' : 'Notes IMDb indicatives', items: orderByScore(filtered).slice(0, 12), ranked: true },
      { title: 'Films à (re)découvrir', kicker: 'Grand écran', items: orderByScore(filtered.filter(item => item.kind === 'Film')) },
      { title: 'Séries qui marquent', kicker: 'À suivre', items: orderByScore(filtered.filter(item => item.kind === 'Série')) },
      { title: 'L’animation autrement', kicker: 'Univers anime', items: orderByScore(filtered.filter(item => item.kind === 'Animé')) },
    ].filter(section => section.items.length);
  }

  return <div className="app-shell">
    <WindowBar />
    <Sidebar active={active} onNavigate={navigate} onSettings={() => setSettingsOpen(true)} query={query} setQuery={setQuery} savedCount={saved.length} />
    <main className="main-area">
      {active === 'Watch Party' ? <section className="library-page">
        <span className="eyebrow">Regarder ensemble</span>
        <h1>Watch Party<span className="title-dot">.</span></h1>
        <p className="page-intro">Choisis un film ou une série ci-dessous pour créer un salon synchronisé, ou entre le code d’un ami.</p>

        <div className="wp-hub-banner">
          <div className="wp-hub-copy">
            <strong>Rejoindre un salon existant</strong>
            <span>Entre le code partagé par ton ami puis choisis le même titre (ou lance-le directement).</span>
          </div>
          <form
            className="wp-hub-form"
            onSubmit={event => {
              event.preventDefault();
              const code = wpCodeInput.trim().toUpperCase();
              if (!code || wpJoining) return;
              setWpJoining(true);
              const probe = new Peer();
              let settled = false;
              const finish = errMsg => {
                if (settled) return;
                settled = true;
                setWpJoining(false);
                try { probe.destroy(); } catch {}
                if (errMsg) notify('Watch Party', 'error', errMsg);
              };
              const timeout = setTimeout(() => finish(`Salon ${code} introuvable ou hors ligne.`), 8000);
              probe.on('open', () => {
                const conn = probe.connect(`intermovies-wp-${code}`, { reliable: true });
                conn.on('data', data => {
                  if (data?.type === 'sync' && data?.item) {
                    clearTimeout(timeout);
                    finish();
                    setPlayer({
                      ...data.item,
                      initialEpisode: data.episode || null,
                      openWatchParty: true,
                      joinCode: code,
                    });
                  }
                });
                conn.on('error', () => {
                  clearTimeout(timeout);
                  finish(`Impossible de joindre le salon ${code}.`);
                });
              });
              probe.on('error', () => {
                clearTimeout(timeout);
                finish(`Salon ${code} introuvable.`);
              });
            }}
          >
            <input
              type="text"
              value={wpCodeInput}
              onChange={event => setWpCodeInput(event.target.value.toUpperCase())}
              placeholder="Code (ex. IM-4829)"
              maxLength={12}
              aria-label="Code Watch Party"
            />
            <button type="submit" className="accent-button" disabled={wpJoining || !wpCodeInput.trim()}>
              {wpJoining ? 'Connexion…' : 'Rejoindre'}
            </button>
          </form>
        </div>

        <div className="detail-section-head" style={{ marginTop: 28, marginBottom: 16 }}>
          <span className="eyebrow">Créer un salon</span>
          <h2>Choisis un titre à lancer en Watch Party</h2>
        </div>
        <div className="library-grid">
          {catalogueItems.slice(0, 15).map(item => (
            <MovieCard
              key={`wp-${item.id}`}
              item={item}
              saved={saved.includes(item.id)}
              onOpen={chosen => setPlayer({ ...chosen, openWatchParty: true })}
              onPlay={chosen => setPlayer({ ...chosen, openWatchParty: true })}
              onToggleSave={toggleSaved}
            />
          ))}
        </div>
      </section> : active === 'Ma liste' ? <section className="library-page">
        <span className="eyebrow">Votre collection</span><h1>Ma liste<span className="title-dot">.</span></h1><p className="page-intro">Les titres que vous souhaitez retrouver.</p>
        {filtered.length ? <div className="library-grid">{filtered.map(item => <MovieCard key={item.id} item={item} saved onOpen={setSelected} onPlay={setPlayer} onToggleSave={toggleSaved} />)}</div>
          : <div className="empty-library"><span className="empty-mark"><Icon name="bookmark" size={25} /></span><h2>Votre collection commence ici</h2><p>Ajoutez les films et séries à garder sous la main.</p><button className="accent-button" onClick={() => navigate('home')}>Explorer le catalogue</button></div>}
      </section> : <>
        <header className="home-heading">
          <div><span className="eyebrow">{today()}</span><h1>{greeting()}{username ? `, ${username}` : ''}<span className="title-dot">.</span></h1>
            <p>Un bon film, une grande série, un nouvel univers à découvrir.</p></div>
          <div className="heading-actions">
            <label className="main-search"><Icon name="search" size={16} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher un titre" aria-label="Rechercher un film, une série ou un animé" /></label>
            <button className="cineflow-button" onClick={() => { const random = filtered[Math.floor(Math.random() * filtered.length)] || catalog[0]; setSelected(random); }}><Icon name="spark" /> Cineflow <span>Surprends-moi</span></button>
          </div>
        </header>

        {active === 'home' && !query && genre === 'Tout' && <section className="feature">
          <div className="feature-image" style={{ backgroundImage: `url("${featured.backdrop}")` }} />
          <div className="feature-overlay" />
          <div className="feature-copy"><span className="feature-label"><i /> À LA UNE · SÉLECTION DU MOMENT</span>
            <h2>{featured.name}</h2><div className="feature-meta"><span className="imdb-rating"><b>★</b> {featured.score.toFixed(1)} {featured.ratingSource || 'IMDb'}</span><span>{featured.year}</span><span>{featured.genre}</span><span>{featured.duration}</span></div>
            <p>{featured.description}</p><div className="feature-actions">
              <button className="accent-button" onClick={() => setPlayer(featured)}><Icon name="play" size={17} /> Regarder</button>
              <button className="quiet-button" onClick={() => setSelected(featured)}><Icon name="info" size={17} /> Détails</button>
            </div>
          </div>
          <div className="feature-side"><span>CHOIX DE LA RÉDACTION</span><strong>01 <i /> 21</strong></div>
        </section>}

        {active === 'home' && !query && genre === 'Tout' && <section className="cine-mixes">
          <div className="section-title">
            <div><span className="eyebrow">Franchises & Studios phares</span><h2>Univers & Plateformes</h2></div>
            <span className="mix-caption">Explorez chaque franchise</span>
          </div>
          <div className="studio-grid">
            {studios.map(studio => (
              <button
                key={studio.id}
                type="button"
                className="studio-card"
                style={{ '--studio-color': studio.color, '--studio-bg': studio.bg }}
                onMouseEnter={() => setHoveredStudio(studio.id)}
                onMouseLeave={() => setHoveredStudio(current => (current === studio.id ? null : current))}
                onClick={() => openStudio(studio)}
              >
                <StudioIntro studioId={studio.id} active={hoveredStudio === studio.id} />
                <span className="studio-intro-fx" aria-hidden="true" />
                {renderStudioLogo(studio.id)}
              </button>
            ))}
          </div>
        </section>}

        <section className="catalog-heading">
          <div><span className="eyebrow">{active === 'home' ? 'Explorer' : views.find(view => view[0] === active)?.[1] || 'Catalogue'}</span>
            <h2>{query ? `Résultats pour « ${query} »` : genre !== 'Tout' ? genre : active === 'home' ? 'Le catalogue' : views.find(view => view[0] === active)?.[1]}</h2></div>
          <div className="genre-select"><label htmlFor="genre-select">Trier par genre</label><select id="genre-select" value={genre} onChange={event => setGenre(event.target.value)}>
            {['Tout', ...new Set(catalogueItems.map(item => item.genre))].map(value => <option key={value}>{value}</option>)}
          </select></div>
        </section>
        {filtered.length ? visibleSections.map((section, index) => <Shelf key={`${active}-${section.title}`} section={section} saved={saved} onOpen={setSelected} onPlay={setPlayer} onToggleSave={toggleSaved} index={index} />)
          : <div className="empty-library"><h2>Aucun titre pour cette sélection</h2><p>Essaie un autre mot-clé ou un autre genre.</p></div>}
      </>}
      <footer className="app-footer"><span className="footer-dot" /> InterMovies <span>·</span> Un catalogue à explorer, pas à faire défiler.</footer>
    </main>
    {activeStudio && (
      <div className={`studio-page${window.desktop?.isElectron ? ' in-electron' : ''}`} style={{ '--studio-color': activeStudio.color, '--studio-bg': activeStudio.bg }}>
        <div className="studio-page-scroll">
          <div className="studio-page-hero">
            <div className="studio-page-topbar">
              <button type="button" className="player-back" onClick={() => { setActiveStudio(null); setStudioItems([]); }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m15 18-6-6 6-6" />
                </svg>
                Retour à l’accueil
              </button>
            </div>
            <div className="studio-page-brand">
              {renderStudioLogo(activeStudio.id)}
              <p>{activeStudio.subtitle}</p>
            </div>
          </div>

          <div className="studio-page-content">
            {studioLoading ? (
              <div className="detail-page-loading"><div className="player-spinner" /><span>Chargement du catalogue {activeStudio.name}…</span></div>
            ) : studioItems.length ? (
              <>
                {studioItems.some(i => i.kind === 'Film') && (
                  <section className="detail-section">
                    <div className="detail-section-head">
                      <span className="eyebrow">Cinéma</span>
                      <h2>Films {activeStudio.name}</h2>
                    </div>
                    <div className="library-grid">
                      {studioItems.filter(i => i.kind === 'Film').map(item => (
                        <MovieCard key={item.id} item={item} saved={saved.includes(item.id)} onOpen={setSelected} onPlay={setPlayer} onToggleSave={toggleSaved} />
                      ))}
                    </div>
                  </section>
                )}
                {studioItems.some(i => i.kind === 'Série') && (
                  <section className="detail-section">
                    <div className="detail-section-head">
                      <span className="eyebrow">Séries</span>
                      <h2>Séries {activeStudio.name}</h2>
                    </div>
                    <div className="library-grid">
                      {studioItems.filter(i => i.kind === 'Série').map(item => (
                        <MovieCard key={item.id} item={item} saved={saved.includes(item.id)} onOpen={setSelected} onPlay={setPlayer} onToggleSave={toggleSaved} />
                      ))}
                    </div>
                  </section>
                )}
              </>
            ) : (
              <div className="empty-library"><h2>Aucun titre trouvé pour {activeStudio.name}</h2></div>
            )}
          </div>
        </div>
      </div>
    )}
    {selected && <Details item={selected} saved={saved.includes(selected.id)} onClose={() => setSelected(null)} onPlay={setPlayer} onToggleSave={toggleSaved} />}
    {player && <StreamPlayer item={player} username={username} onClose={() => setPlayer(null)} />}
    {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} preferences={preferences} onPreferencesChange={setPreferences} catalogCount={catalogueItems.length}
      tmdbConfigured={tmdbConfigured} tmdbBusy={tmdbBusy} tmdbMessage={tmdbMessage} onSync={loadTmdb} />}
    {toast && <div className={`toast toast-${toast.type}${toastClosing ? ' closing' : ' visible'}`} role={toast.type === 'error' ? 'alert' : 'status'} aria-live={toast.type === 'error' ? 'assertive' : 'polite'}>
      <span className="toast-icon"><Icon name={toast.type === 'error' ? 'alert' : toast.type === 'success' ? 'check' : 'message'} size={20} /></span>
      <span className="toast-copy"><strong>{toast.title}</strong>{toast.description && <span>{toast.description}</span>}</span>
      <button className="toast-close" aria-label="Fermer la notification" onClick={dismissToast}><Icon name="close" size={16} /></button>
      {!toastClosing && <span className="toast-progress" />}
    </div>}
  </div>;
}
