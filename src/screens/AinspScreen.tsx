import { useState, type CSSProperties } from "react";
import { Grain } from "../components/Grain";
import { Glyph, Key, RoundKey } from "../components/Keys";
import { LedLabel, PartDots, Stat } from "../components/Signals";
import { Tile } from "../components/Tile";
import { clock, dayMonth, duration, weekday, weekdayLong } from "../lib/format";
import type { BoardBlock, BoardView, TrackView } from "../model/views";
import "./ainsp.css";

const TRACK_BARS = [10, 18, 12, 24, 16, 28, 14, 22, 26, 12, 20, 28, 16, 10, 24, 18, 26, 14, 22, 12, 28, 18, 10, 20, 16, 24];
const WORKFLOW = ["01 · Inspo", "02 · Shoot", "03 · Eigen beeld"];

type Playback = { playing: boolean; onTogglePlay: () => void };

function TrackBlock({ track, playing, onTogglePlay, onSelect }: { track: TrackView | null; onSelect: () => void } & Playback) {
  const playedBars = track ? Math.round((track.positionSeconds / track.durationSeconds) * TRACK_BARS.length) : 0;
  return (
    <>
      <RoundKey size={52} aria-label={playing ? "Pauzeer track" : "Speel track"} aria-pressed={playing} disabled={!track} onClick={onTogglePlay}>
        {playing ? <Glyph.Pause size={18} /> : <Glyph.Play size={18} />}
      </RoundKey>
      <div className="track__body">
        <button type="button" className="ghost track__title" aria-label="Muziektrack selecteren" onClick={onSelect}>{track?.title ?? "Geen track"}</button>
        <div className="track__bars" aria-hidden="true">
          {TRACK_BARS.map((h, i) => (
            <span key={i} style={{ height: h, background: i < playedBars ? "var(--color-bar-past)" : "var(--color-bar-idle)", animation: playing ? `wave ${0.6 + (i % 5) * 0.12}s ease-in-out ${(i % 7) * 0.05}s infinite alternate` : undefined }} />
          ))}
        </div>
        <div className="track__foot"><span className="mono">Track bij dit bord</span><span className="mono">{track && `${duration(track.positionSeconds)} / ${duration(track.durationSeconds)}`}</span></div>
      </div>
    </>
  );
}

function BlockContent({ block }: { block: Exclude<BoardBlock, { type: "track" }> }) {
  switch (block.type) {
    case "image":
      return block.src
        ? <img className="slot" src={block.src} alt={block.caption} />
        : <span className="slot">{block.caption}</span>;
    case "title":
      return <><span className="big board__slogan">{block.text}</span><span className="mono ink board__subtitle">{block.subtitle}</span></>;
    case "quote":
      return <span className="board__quote">{block.text}</span>;
    case "palette":
      return <><span className="mono ink board__palettelabel">Kleuren van het bord</span><span className="board__palette">{block.colors.map((c) => <span key={c} style={{ background: c }} />)}</span></>;
  }
}

function Block({ block, selected, onSelect, ...playback }: { block: BoardBlock; selected: boolean; onSelect: () => void } & Playback) {
  // Text and palette blocks take their height from their content, as in the design.
  const fixedHeight = block.type === "image" || block.type === "track";
  const style: CSSProperties = { left: block.x, top: block.y, width: block.width, height: fixedHeight ? block.height : undefined };
  const className = `block block--${block.type} ${selected ? "block--on" : ""}`;
  if (block.type === "track") {
    return <div className={`scr ${className}`} style={style}><TrackBlock track={block.track} onSelect={onSelect} {...playback} /></div>;
  }
  return (
    <button type="button" className={`ghost ${className}`} style={style} aria-label={`${block.name} selecteren`} aria-pressed={selected} onClick={onSelect}>
      <BlockContent block={block} />
    </button>
  );
}

export function AinspScreen({ board, onHome, onReady, ...playback }: { board: BoardView; onHome: () => void; onReady: (ready: boolean) => void } & Playback) {
  const [selectedId, setSelectedId] = useState(board.blocks[0]?.id);
  const selected = board.blocks.find((b) => b.id === selectedId);
  const ready = board.readyOn !== null;
  const done = board.blocks.filter((b) => b.done).length;

  return (
    <div className="ainsp">
      <Tile surface="plain" className="board">
        <Grain />
        <div className="board__scroll">
          <div className="board__canvas">
            <div className="board__head">
              <div className="board__label"><span className="mono ink">AINSP · Bord {String(board.number).padStart(2, "0")}</span><PartDots part="ainsp" /></div>
              <span className="big board__title">{board.title}</span>
            </div>
            <div className="board__post"><span className="tag tag--ink">{ready ? "Klaar" : "Concept"}</span><span className="mono ink">{board.postAt ? `Post ${weekday(board.postAt).toLowerCase()} ${dayMonth(board.postAt)} · ${clock(board.postAt)}` : "Geen post gepland"}</span></div>
            <div className="board__flow" role="img" aria-label="Werkwijze: inspo, dan shoot, dan eigen beeld, dan Instagram">
              {WORKFLOW.map((step) => <span key={step} className="board__step"><span className="tag tag--ink">{step}</span><span className="board__dash" /></span>)}
              <span className="tag tag--solid">Instagram</span>
            </div>
            {board.blocks.map((b) => <Block key={b.id} block={b} selected={b.id === selectedId} onSelect={() => setSelectedId(b.id)} {...playback} />)}
            <span className="mono ink board__format">Instagram · 1080 × 1350 · vrij canvas</span>
          </div>
        </div>
      </Tile>

      <div className="ainsp__side">
        <Tile order={1} className="inspect">
          {selected && (
            <>
              <div className="inspect__head">
                <LedLabel state="now">Geselecteerd</LedLabel>
                <span className="inspect__name">{selected.name}</span>
                <span className="mono ink">{selected.typeLabel}</span>
              </div>
              <div className="inspect__grid">
                <span className="mono">Fase</span><span>{selected.phase}</span>
                <span className="mono">Positie</span><span>{selected.x}, {selected.y}</span>
                <span className="mono">Grootte</span><span>{selected.width} × {selected.height}</span>
                <span className="mono">Rol</span><span className="unit">{selected.role}</span>
              </div>
            </>
          )}
        </Tile>
        <Tile surface="screen" order={2} className="progress">
          <span className="mono">Bord af</span>
          <div className="progress__cells" role="img" aria-label={`${done} van ${board.blocks.length} elementen af`}>
            {board.blocks.map((b, i) => <span key={b.id} className={i < done ? "on" : ""} />)}
          </div>
          <Stat value={done} unit={`van ${board.blocks.length} elementen`} size={84} unitSize={16} />
        </Tile>
        <Tile order={3} className="post">
          <div className="post__text"><span className="mono">Volgende post</span><span className="post__date">{board.postAt ? `${weekdayLong(board.postAt)} ${dayMonth(board.postAt)} · ${clock(board.postAt)}` : "Geen post gepland"}</span></div>
          <div className="post__keys">
            {/* STUB: Instagram export is out of scope. This only marks the board as ready. */}
            <Key glyph={<Glyph.Record />} onClick={() => onReady(!ready)}>{ready ? "Terug naar concept" : "Klaar voor Instagram"}</Key>
            <Key glyph={<Glyph.Back />} onClick={onHome}>Terug naar Home</Key>
          </div>
        </Tile>
      </div>
    </div>
  );
}
