import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  Plus,
  Home,
  Folder,
  Library,
  Sparkles,
  Search,
  Bell,
  Share2,
  Download,
  ChevronRight,
  ChevronDown,
  MoreHorizontal,
  Settings,
  UserPlus,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Mic,
  Music,
  Guitar,
  Drum,
  Piano,
  Check,
  Copy,
  X,
  ArrowUpRight,
  Zap,
  Repeat,
  Menu,
  LayoutGrid,
  Link,
  RotateCcw,
  Send,
  Cloud,
  CheckCircle2,
  Loader2,
  Maximize2,
  Command,
  ListMusic,
  Mail,
  Globe,
  FileAudio,
} from 'lucide-react';

const IMAGE_PATHS = {
  studio: '/images/studio-neon.jpg',
  artist: '/images/artist-neon.jpg',
  vertical: '/images/vertical-studio.jpg',
};

const initialProjects = [
  {
    id: 'midnight',
    title: 'Midnight in Mombasa',
    genre: 'Afro-fusion',
    updated: 'Edited just now',
    tracks: 5,
    duration: '2:48',
    image: IMAGE_PATHS.studio,
    accent: '#c9f36b',
  },
  {
    id: 'sunday',
    title: 'Sunday Morning',
    genre: 'Acoustic',
    updated: 'Edited yesterday',
    tracks: 3,
    duration: '3:12',
    image: IMAGE_PATHS.vertical,
    accent: '#a78bfa',
  },
  {
    id: 'coastline',
    title: 'Coastline Dreams',
    genre: 'Ambient',
    updated: 'Edited 3 days ago',
    tracks: 4,
    duration: '4:06',
    image: IMAGE_PATHS.artist,
    accent: '#60a5fa',
  },
  {
    id: 'afterglow',
    title: 'Afterglow',
    genre: 'Lo-fi',
    updated: 'Edited last week',
    tracks: 6,
    duration: '2:24',
    image: IMAGE_PATHS.studio,
    accent: '#f472b6',
  },
];

const makeInitialTracks = () => [
  {
    id: 'vocal',
    name: 'Lead vocal',
    kind: 'Audio',
    color: '#c9f36b',
    regions: [{ start: 5, width: 37 }, { start: 48, width: 25 }],
    seed: 3,
    volume: 78,
    muted: false,
    solo: false,
  },
  {
    id: 'guitar',
    name: 'Acoustic guitar',
    kind: 'Audio',
    color: '#a78bfa',
    regions: [{ start: 0, width: 53 }, { start: 59, width: 19 }],
    seed: 8,
    volume: 64,
    muted: false,
    solo: false,
  },
  {
    id: 'bass',
    name: 'Bass',
    kind: 'MIDI',
    color: '#fb923c',
    regions: [{ start: 8, width: 46 }, { start: 58, width: 20 }],
    seed: 13,
    volume: 72,
    muted: false,
    solo: false,
  },
  {
    id: 'drums',
    name: 'Drums',
    kind: 'MIDI',
    color: '#60a5fa',
    regions: [{ start: 0, width: 70 }, { start: 74, width: 12 }],
    seed: 19,
    volume: 68,
    muted: false,
    solo: false,
  },
  {
    id: 'pad',
    name: 'Warm pad',
    kind: 'MIDI',
    color: '#f472b6',
    regions: [{ start: 2, width: 61 }, { start: 67, width: 17 }],
    seed: 24,
    volume: 54,
    muted: false,
    solo: false,
  },
];

const soundLibrary = [
  { id: 'pad-01', name: 'Warm analog pad', category: 'Pads', color: '#a78bfa', seed: 4, bpm: '82 BPM' },
  { id: 'vocal-02', name: 'Coastal vocal chop', category: 'Vocals', color: '#c9f36b', seed: 11, bpm: '96 BPM' },
  { id: 'beat-03', name: 'Midnight groove', category: 'Beats', color: '#60a5fa', seed: 18, bpm: '120 BPM' },
  { id: 'guitar-04', name: 'Dusty acoustic', category: 'Instruments', color: '#fb923c', seed: 26, bpm: '74 BPM' },
  { id: 'bass-05', name: 'Sub bass pulse', category: 'Bass', color: '#f472b6', seed: 31, bpm: '110 BPM' },
  { id: 'texture-06', name: 'Neon atmosphere', category: 'Textures', color: '#2dd4bf', seed: 39, bpm: '60 BPM' },
];

const cx = (...classes) => classes.filter(Boolean).join(' ');

function formatTime(seconds, precise = false) {
  const safeSeconds = Math.max(0, seconds || 0);
  const minutes = Math.floor(safeSeconds / 60);
  const secs = Math.floor(safeSeconds % 60);
  const base = `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  if (!precise) return base;
  const tenths = Math.floor((safeSeconds % 1) * 10);
  return `${base}.${tenths}`;
}

function Logo({ small = false }) {
  return (
    <div className={cx('brand', small && 'brand-small')}>
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path d="M5 17h4l2.5-8 4.5 15 4-12 3 9 2-4h3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="brand-word">soniq<span className="brand-dot">.</span></span>
      {!small && <span className="brand-beta">BETA</span>}
    </div>
  );
}

function Avatar({ label = 'S', className = '' }) {
  return <span className={cx('avatar', className)} aria-hidden="true">{label}</span>;
}

function IconButton({ label, children, className = '', ...props }) {
  return (
    <button type="button" className={cx('icon-button', className)} aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}

function Waveform({ seed = 1, bars = 72, color = 'currentColor', className = '' }) {
  const heights = useMemo(
    () => Array.from({ length: bars }, (_, index) => {
      const wave = Math.abs(Math.sin(index * 0.43 + seed) * 0.48 + Math.sin(index * 0.14 + seed * 2) * 0.28);
      const detail = ((index * 17 + seed * 11) % 24) / 100;
      return Math.min(94, 13 + wave * 66 + detail);
    }),
    [bars, seed],
  );

  return (
    <div className={cx('waveform', className)} style={{ color }} aria-hidden="true">
      {heights.map((height, index) => <span key={index} style={{ height: `${height}%` }} />)}
    </div>
  );
}

function MidiNotes({ seed = 1 }) {
  const notes = useMemo(
    () => Array.from({ length: 25 }, (_, index) => ({
      left: (index * 17 + seed * 7) % 91,
      top: 12 + ((index * 29 + seed * 13) % 58),
      width: 5 + ((index * 7 + seed) % 12),
    })),
    [seed],
  );
  return (
    <div className="midi-notes" aria-hidden="true">
      {notes.map((note, index) => (
        <span key={index} style={{ left: `${note.left}%`, top: `${note.top}%`, width: `${note.width}%` }} />
      ))}
    </div>
  );
}

function TrackIcon({ track, size = 15 }) {
  if (track.name === 'Drums') return <Drum size={size} />;
  if (track.kind === 'MIDI') return <Piano size={size} />;
  if (track.name.toLowerCase().includes('vocal')) return <Mic size={size} />;
  if (track.name.toLowerCase().includes('guitar')) return <Guitar size={size} />;
  return <Music size={size} />;
}

function Region({ region, track, index }) {
  return (
    <div
      className={cx('region', track.kind === 'MIDI' && 'region-midi')}
      style={{
        left: `${region.start}%`,
        width: `${region.width}%`,
        background: `${track.color}24`,
        borderColor: `${track.color}90`,
        '--track-color': track.color,
      }}
    >
      <div className="region-caption">
        <span>{track.name}</span>
        <span>{track.kind === 'MIDI' ? 'MIDI' : 'WAV'}</span>
      </div>
      {track.kind === 'MIDI' ? <MidiNotes seed={track.seed + index} /> : <Waveform seed={track.seed + index} bars={58} color={track.color} />}
    </div>
  );
}

function TrackRow({ track, position, duration, selected, onSelect, onToggleMute, onToggleSolo, onSeek }) {
  const progress = Math.min(100, (position / duration) * 100);
  const handleSeek = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  return (
    <div className={cx('track-row', selected && 'track-row-selected')}>
      <div className="track-meta" onClick={onSelect} style={{ '--track-color': track.color }}>
        <span className="track-color-bar" />
        <span className="track-icon"><TrackIcon track={track} /></span>
        <div className="track-name">
          <strong>{track.name}</strong>
          <span>{track.kind} <span className="meta-dot">·</span> {track.kind === 'MIDI' ? 'Instrument' : 'Recording'}</span>
        </div>
        <div className="track-buttons">
          <button type="button" className={cx('mute-button', track.muted && 'is-active')} onClick={(event) => { event.stopPropagation(); onToggleMute(track.id); }} aria-label={`${track.muted ? 'Unmute' : 'Mute'} ${track.name}`}>M</button>
          <button type="button" className={cx('solo-button', track.solo && 'is-active')} onClick={(event) => { event.stopPropagation(); onToggleSolo(track.id); }} aria-label={`${track.solo ? 'Unsolo' : 'Solo'} ${track.name}`}>S</button>
        </div>
      </div>
      <div className="track-lane" onClick={handleSeek} role="presentation">
        <div className="lane-grid" />
        {track.regions.map((region, index) => <Region key={`${track.id}-${index}`} region={region} track={track} index={index} />)}
        <div className="playhead" style={{ left: `${progress}%` }} />
      </div>
    </div>
  );
}

function Transport({ playing, onTogglePlay, onStop, onSkip, position, duration, loop, onToggleLoop, metronome, onToggleMetronome, masterVolume, onMasterVolume }) {
  return (
    <div className="transport-bar">
      <div className="transport-controls">
        <IconButton label="Go to start" onClick={() => onSkip(0)}><SkipBack size={17} /></IconButton>
        <button type="button" className={cx('play-button', playing && 'is-playing')} onClick={onTogglePlay} aria-label={playing ? 'Pause playback' : 'Play project'}>
          {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
        <IconButton label="Stop playback" onClick={onStop}><Square size={14} fill="currentColor" /></IconButton>
        <IconButton label="Skip forward" onClick={() => onSkip(Math.min(duration, position + 10))}><SkipForward size={17} /></IconButton>
      </div>
      <div className="time-display"><span className={cx('status-dot', playing && 'is-live')} />{formatTime(position, true)}<span className="time-total">/ {formatTime(duration)}</span></div>
      <div className="transport-options">
        <button type="button" className={cx('text-toggle', loop && 'is-active')} onClick={onToggleLoop}><Repeat size={15} /><span>Loop</span></button>
        <button type="button" className={cx('text-toggle metronome-toggle', metronome && 'is-active')} onClick={onToggleMetronome}><span className="metronome-icon">♩</span><span>Click</span></button>
      </div>
      <div className="master-volume">
        <IconButton label={masterVolume === 0 ? 'Unmute master' : 'Mute master'} onClick={() => onMasterVolume(masterVolume === 0 ? 72 : 0)}>
          {masterVolume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
        </IconButton>
        <input aria-label="Master volume" type="range" min="0" max="100" value={masterVolume} onChange={(event) => onMasterVolume(Number(event.target.value))} style={{ '--range-progress': `${masterVolume}%` }} />
        <span>{masterVolume}</span>
      </div>
    </div>
  );
}

function Arrangement({ tracks, position, duration, playing, onTogglePlay, onStop, onSkip, loop, onToggleLoop, metronome, onToggleMetronome, masterVolume, onMasterVolume, selectedTrack, onSelectTrack, onToggleMute, onToggleSolo, onSeek, onAddTrack, onOpenMixer }) {
  const progress = Math.min(100, (position / duration) * 100);
  const bars = [1, 5, 9, 13, 17, 21, 25, 29];

  return (
    <section className="studio-panel arrangement-panel">
      <div className="studio-toolbar">
        <div className="session-info">
          <span className="session-label"><AudioLines size={15} /> Arrangement</span>
          <span className="toolbar-divider" />
          <span className="session-detail">120 <small>BPM</small></span>
          <span className="session-detail">C# <small>minor</small></span>
        </div>
        <div className="studio-actions">
          <button type="button" className="small-button" onClick={onAddTrack}><Plus size={15} /> Add track</button>
          <button type="button" className="small-button" onClick={onOpenMixer}><SlidersHorizontal size={15} /> Mixer</button>
          <IconButton label="More arrangement options"><MoreHorizontal size={18} /></IconButton>
        </div>
      </div>
      <div className="arrangement">
        <div className="timeline-header">
          <div className="timeline-label">TRACKS <span>{tracks.length}</span></div>
          <div className="timeline-ruler">
            {bars.map((bar) => <span key={bar} style={{ left: `${((bar - 1) / 32) * 100}%` }}>{bar}</span>)}
            <div className="ruler-playhead" style={{ left: `${progress}%` }} />
          </div>
        </div>
        <div className="track-list">
          {tracks.map((track) => (
            <TrackRow
              key={track.id}
              track={track}
              position={position}
              duration={duration}
              selected={selectedTrack === track.id}
              onSelect={() => onSelectTrack(track.id)}
              onToggleMute={onToggleMute}
              onToggleSolo={onToggleSolo}
              onSeek={onSeek}
            />
          ))}
        </div>
      </div>
      <Transport
        playing={playing}
        onTogglePlay={onTogglePlay}
        onStop={onStop}
        onSkip={onSkip}
        position={position}
        duration={duration}
        loop={loop}
        onToggleLoop={onToggleLoop}
        metronome={metronome}
        onToggleMetronome={onToggleMetronome}
        masterVolume={masterVolume}
        onMasterVolume={onMasterVolume}
      />
    </section>
  );
}

function Mixer({ tracks, onUpdateTrack, masterVolume, onMasterVolume, playing, onTogglePlay, position, duration }) {
  const anySolo = tracks.some((track) => track.solo);
  return (
    <section className="studio-panel mixer-panel">
      <div className="studio-toolbar">
        <div className="session-info">
          <span className="session-label"><SlidersHorizontal size={15} /> Mixer</span>
          <span className="toolbar-divider" />
          <span className="session-detail">Stereo bus <small>48 kHz</small></span>
        </div>
        <div className="studio-actions">
          <span className="mixer-status"><span className="status-dot" /> All channels ready</span>
          <IconButton label="Reset mixer" onClick={() => tracks.forEach((track) => onUpdateTrack(track.id, { volume: 72, muted: false, solo: false }))}><RotateCcw size={16} /></IconButton>
        </div>
      </div>
      <div className="mixer-content">
        {tracks.map((track) => {
          const channelMuted = track.muted || (anySolo && !track.solo);
          return (
            <div className={cx('mixer-channel', channelMuted && 'channel-muted')} key={track.id} style={{ '--track-color': track.color }}>
              <div className="mixer-channel-head"><TrackIcon track={track} size={16} /><strong>{track.name}</strong></div>
              <div className="mixer-channel-kind">{track.kind}</div>
              <div className="channel-meter"><span style={{ height: `${channelMuted ? 8 : 38 + track.volume * 0.45}%` }} /><span style={{ height: `${channelMuted ? 5 : 25 + track.volume * 0.35}%` }} /></div>
              <div className="channel-fader-wrap">
                <input className="vertical-fader" aria-label={`${track.name} volume`} type="range" min="0" max="100" value={track.volume} onChange={(event) => onUpdateTrack(track.id, { volume: Number(event.target.value) })} />
                <span className="fader-value">{track.volume}</span>
              </div>
              <div className="channel-buttons">
                <button type="button" className={cx('mute-button', track.muted && 'is-active')} onClick={() => onUpdateTrack(track.id, { muted: !track.muted })}>M</button>
                <button type="button" className={cx('solo-button', track.solo && 'is-active')} onClick={() => onUpdateTrack(track.id, { solo: !track.solo })}>S</button>
              </div>
              <div className="channel-pan"><span>L</span><div><span style={{ left: `${50 + (track.seed % 5) * 4}%` }} /></div><span>R</span></div>
            </div>
          );
        })}
        <div className="mixer-channel master-channel" style={{ '--track-color': '#c9f36b' }}>
          <div className="mixer-channel-head"><Volume2 size={16} /><strong>Master</strong></div>
          <div className="mixer-channel-kind">Stereo out</div>
          <div className="channel-meter master-meter"><span style={{ height: `${playing ? 58 + (position % 20) : 12}%` }} /><span style={{ height: `${playing ? 45 + (position % 16) : 8}%` }} /></div>
          <div className="channel-fader-wrap">
            <input className="vertical-fader" aria-label="Master mixer volume" type="range" min="0" max="100" value={masterVolume} onChange={(event) => onMasterVolume(Number(event.target.value))} />
            <span className="fader-value">{masterVolume}</span>
          </div>
          <div className="master-time">{formatTime(position)}<span>/ {formatTime(duration)}</span></div>
          <button type="button" className={cx('master-play', playing && 'is-playing')} onClick={onTogglePlay}>{playing ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}</button>
        </div>
      </div>
    </section>
  );
}

function AIStudio({ prompt, setPrompt, onGenerate, generating, result, onUseResult, compact = false }) {
  const [selectedStyle, setSelectedStyle] = useState('Afro-fusion');
  const styles = ['Afro-fusion', 'Late night', 'Warm analog', 'Dreamy'];

  const generate = () => onGenerate(selectedStyle);

  return (
    <div className={cx('ai-studio', compact && 'ai-studio-compact')}>
      <div className="ai-composer">
        <div className="ai-composer-heading"><span className="ai-spark"><Sparkles size={18} /></span><div><span className="eyebrow">SONIQ AI</span><h2>{compact ? 'Make a little magic.' : 'Start with a feeling.'}</h2></div></div>
        <p>Describe the sound you hear in your head. We’ll help you shape the first sketch.</p>
        <label className="prompt-label" htmlFor={compact ? 'compact-ai-prompt' : 'ai-prompt'}>YOUR IDEA</label>
        <textarea
          id={compact ? 'compact-ai-prompt' : 'ai-prompt'}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="A warm, late-night Afro-fusion groove with laid-back vocals and a soft analog pad…"
          rows={compact ? 3 : 5}
        />
        <div className="style-chips" aria-label="Style suggestions">
          {styles.map((style) => <button type="button" key={style} className={cx('style-chip', selectedStyle === style && 'is-selected')} onClick={() => setSelectedStyle(style)}>{style}</button>)}
        </div>
        <button type="button" className="primary-button ai-generate" onClick={generate} disabled={generating}>
          {generating ? <Loader2 className="spin" size={17} /> : <Sparkles size={17} />}
          {generating ? 'Making your sketch…' : 'Generate a starting point'}
          {!generating && <ArrowUpRight size={16} />}
        </button>
        <span className="ai-footnote"><Zap size={12} /> A little inspiration, never a limitation.</span>
      </div>
      <div className="ai-result-card">
        <img src={IMAGE_PATHS.artist} alt="Neon-lit music production studio" />
        <div className="ai-result-shade" />
        <div className="ai-result-top"><span className="result-badge"><Sparkles size={12} /> AI SKETCH</span><IconButton label="Expand AI preview" onClick={() => window.open(IMAGE_PATHS.artist, '_blank', 'noopener,noreferrer')}><Maximize2 size={16} /></IconButton></div>
        {result ? (
          <div className="ai-result-content">
            <span className="result-kicker">YOUR NEXT IDEA</span>
            <h3>{result.name}</h3>
            <p>{result.style} · {result.bpm} BPM</p>
            <Waveform seed={result.seed} bars={64} color="#c9f36b" />
            <button type="button" className="light-button" onClick={onUseResult}><Plus size={15} /> Add to my project</button>
          </div>
        ) : (
          <div className="ai-result-content ai-result-empty">
            <span className="result-kicker">A BLANK CANVAS, WITH POSSIBILITY</span>
            <h3>Your next idea<br />starts here.</h3>
            <p>Generate a groove, a melody, or a vocal sketch.</p>
            <div className="empty-wave"><Waveform seed={7} bars={52} color="#ffffff70" /></div>
          </div>
        )}
      </div>
    </div>
  );
}

function ProjectCard({ project, onOpen, onPreview, index = 0 }) {
  return (
    <article className="project-card" onClick={() => onOpen(project.id)} tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') onOpen(project.id); }}>
      <div className="project-card-cover">
        <img src={project.image} alt="" style={{ objectPosition: index % 2 ? 'center 35%' : 'center' }} />
        <div className="project-card-shade" />
        <span className="project-format">{project.genre.toUpperCase()}</span>
        <button type="button" className="card-play" aria-label={`Open ${project.title}`} onClick={(event) => { event.stopPropagation(); onPreview(project); }}><Play size={16} fill="currentColor" /></button>
        <div className="cover-art-lines" aria-hidden="true"><span /><span /><span /></div>
      </div>
      <div className="project-card-info">
        <div><strong>{project.title}</strong><span>{project.tracks} tracks <span className="meta-dot">·</span> {project.duration}</span></div>
        <IconButton label={`More options for ${project.title}`} onClick={(event) => { event.stopPropagation(); onOpen(project.id); }}><MoreHorizontal size={17} /></IconButton>
      </div>
      <div className="project-card-updated"><span className="status-dot" />{project.updated}</div>
    </article>
  );
}

function HomeView({ projects, onOpenProject, onNewProject, onExploreSounds, onOpenStudio, onViewProjects, onAI, onPreview }) {
  return (
    <div className="page-content home-page">
      <div className="page-heading">
        <div><span className="eyebrow">YOUR CREATIVE SPACE</span><h1>Welcome back.</h1><p>Pick up where you left off, or start something new.</p></div>
        <button type="button" className="primary-button" onClick={onNewProject}><Plus size={17} /> New project</button>
      </div>
      <section className="hero-banner">
        <img src={IMAGE_PATHS.studio} alt="A neon-lit recording studio ready for a new session" />
        <div className="hero-shade" />
        <div className="hero-copy">
          <span className="hero-kicker"><Sparkles size={13} /> SONIQ STUDIO</span>
          <h2>Make noise.<br /><em>Make something.</em></h2>
          <p>Your ideas, your sounds, your flow.<br />All in one beautiful place.</p>
          <div className="hero-actions"><button type="button" className="hero-primary" onClick={onOpenStudio}>Open your studio <ArrowUpRight size={16} /></button><button type="button" className="hero-secondary" onClick={onExploreSounds}>Explore sounds</button></div>
        </div>
        <div className="hero-note"><span className="hero-note-icon"><AudioLines size={18} /></span><div><strong>Made for your next idea</strong><span>Record. Arrange. Share.</span></div></div>
      </section>
      <div className="section-heading"><div><h2>Jump back in</h2><span>Your latest sessions</span></div><button type="button" onClick={onViewProjects}>View all <ChevronRight size={15} /></button></div>
      <div className="project-grid">
        {projects.slice(0, 4).map((project, index) => <ProjectCard key={project.id} project={project} index={index} onOpen={onOpenProject} onPreview={onPreview} />)}
      </div>
      <div className="home-lower-grid">
        <section className="home-sounds-card">
          <div className="section-heading"><div><h2>Sounds for your next idea</h2><span>Fresh from the Soniq library</span></div><button type="button" onClick={onExploreSounds}>Browse all <ChevronRight size={15} /></button></div>
          <div className="sound-mini-list">
            {soundLibrary.slice(0, 3).map((sound) => <div className="sound-mini" key={sound.id}><span className="sound-mini-icon" style={{ color: sound.color }}><Waveform seed={sound.seed} bars={18} color={sound.color} /></span><div><strong>{sound.name}</strong><span>{sound.category} · {sound.bpm}</span></div><IconButton label={`Preview ${sound.name}`} onClick={() => onPreview(sound)}><Play size={14} fill="currentColor" /></IconButton></div>)}
          </div>
        </section>
        <section className="home-ai-card" onClick={onAI} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') onAI(); }}>
          <span className="home-ai-icon"><Sparkles size={22} /></span><span className="eyebrow">MEET YOUR NEW CREATIVE PARTNER</span><h2>A little AI.<br />A lot of possibility.</h2><p>Turn a thought into a track in seconds.</p><span className="text-link">Try AI Studio <ArrowUpRight size={15} /></span>
        </section>
      </div>
    </div>
  );
}

function ProjectsView({ projects, onOpenProject, onNewProject, onPreview, query, setQuery }) {
  const [layout, setLayout] = useState('grid');
  const filtered = projects.filter((project) => `${project.title} ${project.genre}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="page-content">
      <div className="page-heading"><div><span className="eyebrow">YOUR WORK</span><h1>My projects</h1><p>Every idea has a home. Pick one up and keep going.</p></div><button type="button" className="primary-button" onClick={onNewProject}><Plus size={17} /> New project</button></div>
      <div className="list-toolbar"><div className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your projects…" aria-label="Search projects" />{query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search"><X size={14} /></button>}</div><div className="view-toggle"><button type="button" className={cx(layout === 'grid' && 'is-active')} onClick={() => setLayout('grid')}><LayoutGrid size={16} /> Grid</button><button type="button" className={cx(layout === 'list' && 'is-active')} onClick={() => setLayout('list')}><ListMusic size={16} /> List</button></div></div>
      <div className="section-heading"><div><h2>All projects</h2><span>{filtered.length} {filtered.length === 1 ? 'project' : 'projects'}</span></div></div>
      {filtered.length ? <div className={cx('project-grid', layout === 'list' && 'project-list')}>{filtered.map((project, index) => <ProjectCard key={project.id} project={project} index={index} onOpen={onOpenProject} onPreview={onPreview} />)}</div> : <div className="empty-state"><Folder size={28} /><h3>No projects found</h3><p>Try another search or start a fresh idea.</p><button type="button" className="primary-button" onClick={onNewProject}><Plus size={16} /> Create a project</button></div>}
    </div>
  );
}

function SoundCard({ sound, onPreview }) {
  const [previewing, setPreviewing] = useState(false);
  const handlePreview = () => {
    setPreviewing((value) => !value);
    onPreview(sound);
  };
  return (
    <article className="sound-card">
      <div className="sound-card-art" style={{ '--sound-color': sound.color }}><span className="sound-category">{sound.category}</span><Waveform seed={sound.seed} bars={44} color={sound.color} /><button type="button" className={cx('sound-play', previewing && 'is-playing')} onClick={handlePreview} aria-label={previewing ? `Stop ${sound.name}` : `Preview ${sound.name}`}>{previewing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button><span className="sound-bpm">{sound.bpm}</span></div>
      <div className="sound-card-info"><div><strong>{sound.name}</strong><span>{sound.category} <span className="meta-dot">·</span> Royalty-free</span></div><IconButton label={`More options for ${sound.name}`}><MoreHorizontal size={17} /></IconButton></div>
    </article>
  );
}

function SoundsView({ onPreview, onAI }) {
  const [category, setCategory] = useState('All sounds');
  const categories = ['All sounds', 'Beats', 'Pads', 'Vocals', 'Instruments', 'Bass', 'Textures'];
  const filtered = category === 'All sounds' ? soundLibrary : soundLibrary.filter((sound) => sound.category === category);
  return (
    <div className="page-content sounds-page">
      <div className="page-heading"><div><span className="eyebrow">THE SONIQ LIBRARY</span><h1>Find your sound.</h1><p>Handpicked loops and textures to give your next idea a head start.</p></div><button type="button" className="secondary-button" onClick={onAI}><Sparkles size={16} /> Make with AI</button></div>
      <div className="category-tabs">{categories.map((item) => <button type="button" key={item} className={cx(category === item && 'is-active')} onClick={() => setCategory(item)}>{item}</button>)}</div>
      <div className="section-heading"><div><h2>{category}</h2><span>{filtered.length} sounds to explore</span></div><button type="button" onClick={() => setCategory('All sounds')}><RotateCcw size={14} /> Reset</button></div>
      <div className="sound-grid">{filtered.map((sound) => <SoundCard key={sound.id} sound={sound} onPreview={onPreview} />)}</div>
      <section className="library-cta"><div><span className="ai-spark"><Sparkles size={19} /></span><div><h3>Can’t find the exact feeling?</h3><p>Describe it to Soniq AI and make a custom starting point.</p></div></div><button type="button" className="primary-button" onClick={onAI}>Open AI Studio <ArrowUpRight size={16} /></button></section>
    </div>
  );
}

function AIPage(props) {
  return (
    <div className="page-content ai-page">
      <div className="page-heading"><div><span className="eyebrow">SONIQ AI STUDIO</span><h1>From a thought to a track.</h1><p>A creative partner for the first spark, not the final say.</p></div><span className="ai-page-badge"><Sparkles size={14} /> AI POWERED</span></div>
      <AIStudio {...props} />
      <div className="ai-capabilities">
        <div><span><Zap size={18} /></span><div><strong>Beat making</strong><p>Find a groove that fits your mood.</p></div></div>
        <div><span><Music size={18} /></span><div><strong>Melody sketches</strong><p>Hear an idea before you record it.</p></div></div>
        <div><span><SlidersHorizontal size={18} /></span><div><strong>Stem separation</strong><p>Make space for every element.</p></div></div>
      </div>
    </div>
  );
}

function Sidebar({ view, setView, projects, currentProjectId, onOpenProject, onNewProject, mobileOpen, onCloseMobile }) {
  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'studio', label: 'Studio', icon: AudioLines },
    { id: 'projects', label: 'My projects', icon: Folder, count: projects.length },
    { id: 'sounds', label: 'Sounds', icon: Library },
    { id: 'ai', label: 'AI Studio', icon: Sparkles, badge: 'AI' },
  ];
  const navigate = (id) => { setView(id); onCloseMobile(); };
  return (
    <aside className={cx('sidebar', mobileOpen && 'sidebar-open')}>
      <div className="sidebar-top"><Logo /><IconButton className="mobile-close" label="Close navigation" onClick={onCloseMobile}><X size={19} /></IconButton></div>
      <button type="button" className="new-project-button" onClick={onNewProject}><Plus size={17} /><span>New project</span><kbd>⌘ N</kbd></button>
      <nav className="main-nav" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return <button type="button" key={item.id} className={cx('nav-item', view === item.id && 'is-active', item.id === 'ai' && 'ai-nav-item')} onClick={() => navigate(item.id)}><Icon size={18} /><span>{item.label}</span>{item.count && <span className="nav-count">{item.count}</span>}{item.badge && <span className="nav-badge">{item.badge}</span>}</button>;
        })}
      </nav>
      <div className="sidebar-divider" />
      <div className="sidebar-section-label"><span>RECENT PROJECTS</span><IconButton label="Create a project" onClick={onNewProject}><Plus size={14} /></IconButton></div>
      <div className="recent-projects">
        {projects.slice(0, 4).map((project) => <button type="button" key={project.id} className={cx('recent-project', view === 'studio' && currentProjectId === project.id && 'is-active')} onClick={() => { onOpenProject(project.id); onCloseMobile(); }}><span className="recent-project-dot" style={{ background: project.accent }} /><span>{project.title}</span>{view === 'studio' && currentProjectId === project.id && <span className="recent-equalizer"><i /><i /><i /></span>}</button>)}
      </div>
      <div className="sidebar-spacer" />
      <div className="sidebar-ai-card" onClick={() => navigate('ai')} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') navigate('ai'); }}><span className="sidebar-ai-icon"><Sparkles size={17} /></span><strong>Make more with AI</strong><p>Your next idea is one prompt away.</p><span className="text-link">Explore AI <ArrowUpRight size={13} /></span></div>
      <div className="sidebar-profile"><Avatar label="S" /><div><strong>Your profile</strong><span>Free plan</span></div><IconButton label="Profile settings"><Settings size={17} /></IconButton></div>
    </aside>
  );
}

function Topbar({ view, currentProject, onOpenSearch, onShare, onExport, onOpenMobile, notify }) {
  const labels = { home: 'Home', studio: 'Studio', projects: 'My projects', sounds: 'Sounds', ai: 'AI Studio' };
  return (
    <header className="topbar">
      <div className="topbar-left"><IconButton className="mobile-menu" label="Open navigation" onClick={onOpenMobile}><Menu size={20} /></IconButton><div className="breadcrumbs"><span>Soniq</span><ChevronRight size={13} /><strong>{view === 'studio' ? currentProject.title : labels[view]}</strong>{view === 'studio' && <span className="saved-state"><Cloud size={13} /> Saved</span>}</div></div>
      <div className="topbar-actions">
        <button type="button" className="top-search" onClick={onOpenSearch}><Search size={16} /><span>Search</span><kbd>⌘ K</kbd></button>
        <IconButton label="Notifications" onClick={() => notify('You’re all caught up')}><Bell size={18} /><span className="notification-dot" /></IconButton>
        <span className="topbar-divider" />
        <button type="button" className="topbar-button" onClick={onShare}><Share2 size={16} /><span>Share</span></button>
        <button type="button" className="export-button" onClick={onExport}><Download size={16} /><span>Export</span></button>
        <Avatar label="S" className="top-avatar" />
      </div>
    </header>
  );
}

function StudioFooter({ onAI, onInvite }) {
  return (
    <div className="studio-footer-grid">
      <section className="studio-ai-promo" onClick={onAI} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') onAI(); }}><span className="studio-ai-promo-icon"><Sparkles size={20} /></span><div><span className="eyebrow">SONIQ AI</span><h3>Need a little magic?</h3><p>Turn a thought into a beat, melody, or vocal.</p></div><button type="button" className="small-button" onClick={(event) => { event.stopPropagation(); onAI(); }}>Create with AI <ArrowUpRight size={14} /></button></section>
      <section className="collaboration-card"><div className="collaboration-avatars"><Avatar label="S" /><Avatar label="J" /><Avatar label="+" /></div><div><strong>Better together</strong><p>Invite your crew to this project.</p></div><button type="button" className="small-button" onClick={onInvite}><UserPlus size={14} /> Invite</button></section>
    </div>
  );
}

function Modal({ title, eyebrow, children, onClose, className = '' }) {
  useEffect(() => {
    const handleKey = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={cx('modal', className)} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2>{title}</h2></div><IconButton label="Close dialog" onClick={onClose}><X size={19} /></IconButton></div>
        {children}
      </div>
    </div>
  );
}

function NewProjectModal({ onClose, onCreate }) {
  const [name, setName] = useState('');
  const [genre, setGenre] = useState('Afro-fusion');
  const submit = (event) => { event.preventDefault(); if (name.trim()) onCreate(name.trim(), genre); };
  return (
    <Modal title="Start something new" eyebrow="NEW PROJECT" onClose={onClose} className="modal-small">
      <form className="modal-form" onSubmit={submit}><label>Project name<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Give your idea a name…" required /></label><label>Starting genre<div className="select-wrap"><select value={genre} onChange={(event) => setGenre(event.target.value)}><option>Afro-fusion</option><option>Acoustic</option><option>Ambient</option><option>Lo-fi</option><option>Electronic</option></select><ChevronDown size={15} /></div></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button"><Plus size={16} /> Create project</button></div></form>
    </Modal>
  );
}

function ShareModal({ project, onClose, notify }) {
  const [copied, setCopied] = useState(false);
  const shareUrl = `${window.location.origin}/share/${project.id}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(shareUrl); } catch { /* Clipboard can be unavailable in preview iframes. */ }
    setCopied(true);
    notify('Project link copied');
    window.setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Modal title="Share your project" eyebrow="COLLABORATE" onClose={onClose} className="modal-small">
      <div className="share-project-summary"><img src={project.image} alt="" /><div><strong>{project.title}</strong><span>{project.genre} · {project.tracks} tracks</span></div></div>
      <div className="share-options"><button type="button" className="share-option is-active"><Globe size={19} /><div><strong>Anyone with the link</strong><span>Can view and comment</span></div><Check size={16} /></button><button type="button" className="share-option"><UserPlus size={19} /><div><strong>Invite by email</strong><span>Collaborate in real time</span></div><ChevronRight size={16} /></button></div>
      <label className="share-link-label">PROJECT LINK</label><div className="copy-field"><Link size={15} /><span>{shareUrl}</span><button type="button" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? 'Copied' : 'Copy'}</button></div>
      <div className="modal-actions"><button type="button" className="primary-button" onClick={copy}>{copied ? <Check size={16} /> : <Share2 size={16} />}{copied ? 'Link copied' : 'Copy project link'}</button></div>
    </Modal>
  );
}

function ExportModal({ project, onClose, notify }) {
  const [format, setFormat] = useState('WAV');
  const [quality, setQuality] = useState('High quality');
  const submit = (event) => { event.preventDefault(); notify(`Preparing ${project.title} as ${format}`); onClose(); };
  return (
    <Modal title="Export your project" eyebrow="TAKE IT WITH YOU" onClose={onClose} className="modal-small">
      <form className="modal-form" onSubmit={submit}><div className="export-project"><FileAudio size={22} /><div><strong>{project.title}</strong><span>Full mix · {project.duration}</span></div><CheckCircle2 size={18} /></div><label>File format<div className="format-options">{['WAV', 'MP3', 'MIDI'].map((item) => <button type="button" key={item} className={cx(format === item && 'is-selected')} onClick={() => setFormat(item)}><FileAudio size={17} />{item}{format === item && <Check size={14} />}</button>)}</div></label><label>Quality<div className="select-wrap"><select value={quality} onChange={(event) => setQuality(event.target.value)}><option>High quality</option><option>Standard</option><option>Compact</option></select><ChevronDown size={15} /></div></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button"><Download size={16} /> Export {format}</button></div></form>
    </Modal>
  );
}

function InviteModal({ project, onClose, notify }) {
  const [email, setEmail] = useState('');
  const submit = (event) => { event.preventDefault(); if (email.trim()) { notify(`Invitation sent to ${email}`); onClose(); } };
  return (
    <Modal title="Invite your crew" eyebrow="COLLABORATE" onClose={onClose} className="modal-small"><form className="modal-form" onSubmit={submit}><p className="modal-description">Create something together in <strong>{project.title}</strong>.</p><label>Email address<div className="input-with-icon"><Mail size={16} /><input autoFocus type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="producer@example.com" required /></div></label><label>Permission<div className="select-wrap"><select><option>Can edit</option><option>Can comment</option><option>Can view</option></select><ChevronDown size={15} /></div></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button"><Send size={16} /> Send invitation</button></div></form></Modal>
  );
}

function SearchModal({ projects, query, setQuery, onOpenProject, onClose }) {
  const filtered = projects.filter((project) => `${project.title} ${project.genre}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <Modal title="Search Soniq" eyebrow="FIND YOUR FLOW" onClose={onClose} className="modal-small search-modal"><div className="modal-search-field"><Search size={18} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search projects, sounds, or ideas…" /><kbd>ESC</kbd></div><div className="search-results">{filtered.length ? filtered.map((project) => <button type="button" key={project.id} onClick={() => onOpenProject(project.id)}><img src={project.image} alt="" /><div><strong>{project.title}</strong><span>{project.genre} · {project.updated}</span></div><ArrowUpRight size={16} /></button>) : <div className="search-empty"><Search size={22} /><p>No results for “{query}”</p></div>}</div><div className="search-hint"><Command size={13} /> Quick search across your workspace</div></Modal>
  );
}

function AIModal(props) {
  return <Modal title="AI Studio" eyebrow="MAKE WITH SONIQ" onClose={props.onClose} className="modal-wide"><AIStudio {...props} compact /></Modal>;
}

function Toast({ message }) {
  return <div className="toast" role="status"><CheckCircle2 size={17} /><span>{message}</span></div>;
}

export default function App() {
  const [view, setView] = useState('studio');
  const [activeTab, setActiveTab] = useState('arrangement');
  const [projects, setProjects] = useState(initialProjects);
  const [currentProjectId, setCurrentProjectId] = useState('midnight');
  const [tracks, setTracks] = useState(makeInitialTracks);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(32);
  const [duration] = useState(168);
  const [loop, setLoop] = useState(true);
  const [metronome, setMetronome] = useState(false);
  const [masterVolume, setMasterVolume] = useState(72);
  const [selectedTrack, setSelectedTrack] = useState('vocal');
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [projectQuery, setProjectQuery] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const audioRef = useRef(null);
  const currentProject = projects.find((project) => project.id === currentProjectId) || projects[0];

  const notify = (message) => setToast(message);

  useEffect(() => {
    const handleShortcut = (event) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      if (key === 'k') {
        event.preventDefault();
        setSearchQuery('');
        setModal('search');
      }
      if (key === 'n') {
        event.preventDefault();
        setModal('new-project');
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (!playing) return undefined;
    const interval = window.setInterval(() => {
      setPosition((value) => {
        const next = value + 0.1;
        if (next >= duration) {
          if (loop) return 0;
          setPlaying(false);
          return duration;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [duration, loop, playing]);

  const stopAudio = () => {
    if (!audioRef.current) return;
    const { context, oscillators } = audioRef.current;
    oscillators.forEach((oscillator) => { try { oscillator.stop(); } catch { /* Already stopped. */ } });
    context.close().catch(() => {});
    audioRef.current = null;
  };

  const startAudio = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const context = new AudioContext();
      const master = context.createGain();
      master.gain.setValueAtTime((masterVolume / 100) * 0.055, context.currentTime);
      master.connect(context.destination);
      const oscillators = [196, 246.94, 293.66].map((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = index === 0 ? 'sine' : 'triangle';
        oscillator.frequency.setValueAtTime(frequency, context.currentTime);
        gain.gain.setValueAtTime(index === 0 ? 0.5 : 0.18, context.currentTime);
        oscillator.connect(gain);
        gain.connect(master);
        oscillator.start();
        return oscillator;
      });
      audioRef.current = { context, master, oscillators };
      context.resume();
    } catch { /* The visual transport still works when audio is unavailable. */ }
  };

  useEffect(() => () => stopAudio(), []);

  useEffect(() => {
    if (audioRef.current) audioRef.current.master.gain.setTargetAtTime((masterVolume / 100) * 0.055, audioRef.current.context.currentTime, 0.05);
  }, [masterVolume]);

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      stopAudio();
    } else {
      setPlaying(true);
      startAudio();
    }
  };

  const stopPlayback = () => {
    setPlaying(false);
    setPosition(0);
    stopAudio();
  };

  const openProject = (id) => {
    setCurrentProjectId(id);
    setView('studio');
    setActiveTab('arrangement');
    setMobileNav(false);
    const project = projects.find((item) => item.id === id);
    if (project) notify(`Opened ${project.title}`);
  };

  const createProject = (name, genre) => {
    const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'untitled'}-${Date.now()}`;
    const project = { id, title: name, genre, updated: 'Edited just now', tracks: 0, duration: '0:00', image: IMAGE_PATHS.artist, accent: '#c9f36b' };
    setProjects((value) => [project, ...value]);
    setCurrentProjectId(id);
    setTracks([]);
    setPosition(0);
    setModal(null);
    setView('studio');
    setActiveTab('arrangement');
    notify(`${name} is ready for your ideas`);
  };

  const addTrack = () => {
    const palette = ['#2dd4bf', '#facc15', '#f87171', '#a78bfa', '#60a5fa'];
    const id = `track-${Date.now()}`;
    const track = { id, name: `New track ${tracks.length + 1}`, kind: 'MIDI', color: palette[tracks.length % palette.length], regions: [{ start: 12, width: 45 }], seed: tracks.length * 7 + 4, volume: 72, muted: false, solo: false };
    setTracks((value) => [...value, track]);
    setSelectedTrack(id);
    setProjects((value) => value.map((project) => project.id === currentProjectId ? { ...project, tracks: project.tracks + 1 } : project));
    notify('Track added to your arrangement');
  };

  const updateTrack = (id, changes) => setTracks((value) => value.map((track) => track.id === id ? { ...track, ...changes } : track));
  const toggleMute = (id) => { const track = tracks.find((item) => item.id === id); if (track) updateTrack(id, { muted: !track.muted }); };
  const toggleSolo = (id) => { const track = tracks.find((item) => item.id === id); if (track) updateTrack(id, { solo: !track.solo }); };

  const generateAI = (style) => {
    if (!aiPrompt.trim()) {
      notify('Describe a sound first — even a few words is enough');
      return;
    }
    setAiGenerating(true);
    window.setTimeout(() => {
      const words = aiPrompt.trim().split(' ').slice(0, 4).join(' ');
      setAiResult({ name: words.charAt(0).toUpperCase() + words.slice(1) || 'Midnight sketch', style: style || 'Afro-fusion', bpm: '120', seed: 42 });
      setAiGenerating(false);
      notify('Your AI sketch is ready to explore');
    }, 1100);
  };

  const useAIResult = () => {
    if (!aiResult) return;
    const id = `ai-${Date.now()}`;
    setTracks((value) => [...value, { id, name: aiResult.name, kind: 'MIDI', color: '#c9f36b', regions: [{ start: 10, width: 52 }], seed: aiResult.seed, volume: 72, muted: false, solo: false }]);
    setCurrentProjectId((value) => value);
    setProjects((value) => value.map((project) => project.id === currentProjectId ? { ...project, tracks: project.tracks + 1 } : project));
    setModal(null);
    setView('studio');
    setActiveTab('arrangement');
    notify('AI sketch added to your project');
  };

  const previewItem = (item) => {
    if (item.title) {
      openProject(item.id);
      if (!playing) togglePlay();
    } else {
      notify(`Previewing ${item.name} · ${item.bpm}`);
    }
  };

  const openAI = () => { setView('ai'); setModal(null); setMobileNav(false); };
  const closeModal = () => setModal(null);
  const aiProps = { prompt: aiPrompt, setPrompt: setAiPrompt, onGenerate: generateAI, generating: aiGenerating, result: aiResult, onUseResult: useAIResult };

  const renderContent = () => {
    if (view === 'home') return <HomeView projects={projects} onOpenProject={openProject} onNewProject={() => setModal('new-project')} onExploreSounds={() => setView('sounds')} onOpenStudio={() => setView('studio')} onViewProjects={() => setView('projects')} onAI={openAI} onPreview={previewItem} />;
    if (view === 'projects') return <ProjectsView projects={projects} onOpenProject={openProject} onNewProject={() => setModal('new-project')} onPreview={previewItem} query={projectQuery} setQuery={setProjectQuery} />;
    if (view === 'sounds') return <SoundsView onPreview={previewItem} onAI={openAI} />;
    if (view === 'ai') return <AIPage {...aiProps} />;
    return (
      <div className="page-content studio-page">
        <div className="project-title-row">
          <div className="project-identity"><img src={currentProject.image} alt="" /><div><span className="eyebrow">YOUR STUDIO <span className="project-status"><span className="status-dot" /> LIVE SESSION</span></span><h1>{currentProject.title}</h1><p>{currentProject.genre} <span className="meta-dot">·</span> {tracks.length} tracks <span className="meta-dot">·</span> Saved just now</p></div></div>
          <div className="project-heading-actions"><button type="button" className="secondary-button" onClick={() => setModal('invite')}><UserPlus size={16} /> Invite</button><IconButton label="Project options"><MoreHorizontal size={19} /></IconButton></div>
        </div>
        <div className="workspace-tabs"><button type="button" className={cx(activeTab === 'arrangement' && 'is-active')} onClick={() => setActiveTab('arrangement')}><AudioLines size={15} /> Arrangement</button><button type="button" className={cx(activeTab === 'mixer' && 'is-active')} onClick={() => setActiveTab('mixer')}><SlidersHorizontal size={15} /> Mixer</button><button type="button" className={cx(activeTab === 'ai' && 'is-active')} onClick={() => setActiveTab('ai')}><Sparkles size={15} /> AI tools <span className="tab-new">NEW</span></button><span className="tabs-spacer" /><span className="session-save"><Check size={13} /> All changes saved</span><IconButton label="Project settings"><Settings size={17} /></IconButton></div>
        {activeTab === 'arrangement' && <Arrangement tracks={tracks} position={position} duration={duration} playing={playing} onTogglePlay={togglePlay} onStop={stopPlayback} onSkip={setPosition} loop={loop} onToggleLoop={() => setLoop((value) => !value)} metronome={metronome} onToggleMetronome={() => setMetronome((value) => !value)} masterVolume={masterVolume} onMasterVolume={setMasterVolume} selectedTrack={selectedTrack} onSelectTrack={setSelectedTrack} onToggleMute={toggleMute} onToggleSolo={toggleSolo} onSeek={setPosition} onAddTrack={addTrack} onOpenMixer={() => setActiveTab('mixer')} />}
        {activeTab === 'mixer' && <Mixer tracks={tracks} onUpdateTrack={updateTrack} masterVolume={masterVolume} onMasterVolume={setMasterVolume} playing={playing} onTogglePlay={togglePlay} position={position} duration={duration} />}
        {activeTab === 'ai' && <section className="studio-panel studio-ai-panel"><AIStudio {...aiProps} compact /></section>}
        {activeTab !== 'ai' && <StudioFooter onAI={openAI} onInvite={() => setModal('invite')} />}
      </div>
    );
  };

  return (
    <div className="app-shell">
      <Sidebar view={view} setView={setView} projects={projects} currentProjectId={currentProjectId} onOpenProject={openProject} onNewProject={() => setModal('new-project')} mobileOpen={mobileNav} onCloseMobile={() => setMobileNav(false)} />
      {mobileNav && <button type="button" className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
      <main className="main-shell">
        <Topbar view={view} currentProject={currentProject} onOpenSearch={() => { setSearchQuery(''); setModal('search'); }} onShare={() => setModal('share')} onExport={() => setModal('export')} onOpenMobile={() => setMobileNav(true)} notify={notify} />
        <div className="workspace">{renderContent()}</div>
      </main>
      {modal === 'new-project' && <NewProjectModal onClose={closeModal} onCreate={createProject} />}
      {modal === 'share' && <ShareModal project={currentProject} onClose={closeModal} notify={notify} />}
      {modal === 'export' && <ExportModal project={currentProject} onClose={closeModal} notify={notify} />}
      {modal === 'invite' && <InviteModal project={currentProject} onClose={closeModal} notify={notify} />}
      {modal === 'search' && <SearchModal projects={projects} query={searchQuery} setQuery={setSearchQuery} onOpenProject={(id) => { openProject(id); closeModal(); }} onClose={closeModal} />}
      {modal === 'ai' && <AIModal {...aiProps} onClose={closeModal} />}
      {toast && <Toast message={toast} />}
    </div>
  );
}
