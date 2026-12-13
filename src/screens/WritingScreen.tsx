import { useState } from "react";
import { Dial } from "../components/Dial";
import { Grain } from "../components/Grain";
import { LedLabel, PartDots, Stat, Waveform } from "../components/Signals";
import { Tile } from "../components/Tile";
import { clock, countWords, dayMonthYear, matchLength, UNTITLED } from "../lib/format";
import type { CopyworkView, DocumentView, ProfileView, WritingView } from "../model/views";
import "./writing.css";

const Chevron = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke={open ? "#111" : "#4A4A46"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={open ? "M6 9l6 6 6-6" : "M9 6l6 6-6 6"} />
  </svg>
);

function Editor({ document, onBody, onTitle }: { document: DocumentView; onBody: (body: string) => void; onTitle: (title: string) => void }) {
  return (
    <div className="editor">
      <div className="editor__column">
        <input className="editor__title" lang="nl" aria-label="Titel" placeholder={UNTITLED} value={document.title} autoFocus={!document.title && !document.body} onChange={(e) => onTitle(e.target.value)} />
        <span className="mono">{dayMonthYear(document.date)} · {countWords(document.body)} woorden in dit document</span>
        <textarea className="ta editor__text" lang="nl" aria-label={`Tekst van ${document.title || UNTITLED}`} value={document.body} onChange={(e) => onBody(e.target.value)} />
      </div>
    </div>
  );
}

function Copywork({ copywork, onTyped }: { copywork: CopyworkView; onTyped: (typed: string) => void }) {
  const { source, typed } = copywork;
  const matched = matchLength(source, typed);
  const wrong = typed.length > matched;
  return (
    <div className="copy">
      <div className="copy__head">
        <h1 className="copy__title">{copywork.title}</h1>
        <span className="mono">{copywork.byline} · passage {Math.round((matched / source.length) * 100)}% overgetypt</span>
      </div>
      <div className="copy__columns">
        <div className="copy__source">
          <span className="mono">Bron</span>
          <p>
            <span className="copy__done">{source.slice(0, matched)}</span>
            <span className={wrong ? "copy__next copy__next--wrong" : "copy__next"}>{source.slice(matched, matched + 1)}</span>
            {source.slice(matched + 1)}
          </p>
        </div>
        <div className="copy__typed">
          <span className="mono">Jouw tekst</span>
          <textarea className="ta" lang="nl" spellCheck={false} autoCorrect="off" autoCapitalize="off" aria-label="Jouw copywork" value={typed} onChange={(e) => onTyped(e.target.value)} />
        </div>
      </div>
    </div>
  );
}

type WritingScreenProps = {
  writing: WritingView;
  profile: ProfileView;
  saveFailed: boolean;
  onBody: (body: string) => void;
  onTitle: (title: string) => void;
  onTyped: (typed: string) => void;
  onOpen: (documentId: number) => void;
  onCreate: (folderId: number) => void;
};

export function WritingScreen({ writing, profile, saveFailed, onBody, onTitle, onTyped, onOpen, onCreate }: WritingScreenProps) {
  const { document, copywork, goalWords } = writing;
  const [mode, setMode] = useState<"free" | "copy">("free");
  const [openFolder, setOpenFolder] = useState<number | null>(document?.folderId ?? writing.folders[0]?.id ?? null);

  const total = writing.otherWordsToday + (document ? Math.max(0, countWords(document.body) - writing.startWords) : 0);
  const goalPct = Math.min(100, Math.round((total / goalWords) * 100));
  const peak = Math.max(...writing.history, total, 1);
  const barHeight = (words: number) => Math.max(5, Math.round((words / peak) * 96));
  const sweep = Math.round(2.7 * goalPct);
  const bars = [
    ...writing.history.map((v) => ({ height: barHeight(v), color: v ? "var(--color-idle)" : "#4A4A46" })),
    { height: barHeight(total), color: "var(--color-bar-past)" },
  ];

  const savedAt = mode === "free" ? document?.savedAt : copywork?.savedAt;
  const crumb = mode === "copy" ? `Copywork / ${copywork?.title}` : document ? `${document.folderName} / ${document.title || UNTITLED}` : "Schrijven";

  return (
    <div className="writing">
      <Tile className="folders">
        <span className="mono folders__label">Mappen</span>
        {writing.folders.map((folder) => {
          const open = folder.id === openFolder;
          return (
            <div key={folder.id} className="folders__group">
              <button type="button" className="row" aria-expanded={open} style={{ fontWeight: open ? 500 : 400 }} onClick={() => setOpenFolder(open ? null : folder.id)}>
                <Chevron open={open} />
                <span className="folders__name">{folder.name}</span>
                <span className="mono">{folder.documents.length}</span>
              </button>
              {open && (
                <div className="folders__docs">
                  {folder.documents.map((d) => {
                    const on = mode === "free" && d.id === document?.id;
                    return (
                      <button key={d.id} type="button" className={`row ${on ? "row--on" : ""}`} aria-current={on ? "true" : undefined} onClick={() => { setMode("free"); if (d.id !== document?.id) onOpen(d.id); }}>
                        <span className="folders__doc" style={{ color: d.id === document?.id ? undefined : "#4A4A46" }}>{d.label} · {(d.id === document?.id ? document.title : d.title) || UNTITLED}</span>
                      </button>
                    );
                  })}
                  <button type="button" className="row" onClick={() => { setMode("free"); onCreate(folder.id); }}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#4A4A46" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                    <span className="folders__doc" style={{ color: "#4A4A46" }}>Nieuw document</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {copywork && <><span className="mono folders__label folders__label--copy">Copywork</span>
        <button type="button" className={`row folders__copy ${mode === "copy" ? "row--on" : ""}`} aria-current={mode === "copy" ? "true" : undefined} onClick={() => setMode("copy")}>
          <span className="folders__copyhead"><span className="folders__copytitle">{copywork.title}</span><span className="mono">{copywork.bookPct}%</span></span>
          <span className="folders__track"><span style={{ width: `${copywork.bookPct}%` }} /></span>
        </button></>}
        <div className="speaker folders__speaker" aria-hidden="true" />
      </Tile>

      <Tile surface="paper" order={1} className="sheet">
        <header className="sheet__head">
          <span className="mono ink">{crumb}</span>
          {saveFailed
            ? <LedLabel state="now">Niet bewaard</LedLabel>
            : savedAt && <LedLabel state="done">Bewaard · {clock(savedAt)}</LedLabel>}
        </header>
        {mode === "free" && document && <Editor key={document.id} document={document} onBody={onBody} onTitle={onTitle} />}
        {mode === "free" && !document && <div className="editor"><div className="editor__column"><span className="caption">Nog geen document. Maak er links een aan in een map.</span></div></div>}
        {mode === "copy" && copywork && <Copywork copywork={copywork} onTyped={onTyped} />}
      </Tile>

      <div className="writing__side">
        <Tile surface="screen" order={2} className="today">
          <div className="today__head"><LedLabel state="now" blink>Woorden vandaag</LedLabel><span className="mono">14 d</span></div>
          <Waveform bars={bars} gap={7} align="bottom" className="today__bars" label="Woorden per dag, laatste 14 dagen" />
          <Stat value={total} unit={`van ${goalWords}`} size={96} />
        </Tile>

        <Tile order={3} className="goal">
          <div className="dial goal__dial" style={{ background: `conic-gradient(from 225deg, #2F6FD6 0deg, #5E90E0 ${sweep}deg, #C9C9C5 ${sweep}deg 270deg, #EDEDEA 270deg)` }}>
            <Grain />
            <Dial percent={goalPct} size={98} label={`Dagdoel op ${goalPct} procent`} />
          </div>
          <div className="goal__text">
            <span className="mono">Dagdoel</span>
            <div className="stat__value" style={{ gap: 4 }}><span className="big" style={{ fontSize: 60 }}>{goalPct}</span><span className="unit" style={{ fontSize: 16 }}>%</span></div>
            <span className="caption">Streak {profile.streakDays} {profile.streakDays === 1 ? "dag" : "dagen"}</span>
          </div>
        </Tile>

        {copywork && <Tile surface="plain" order={4} className="chip chip--writing book">
          <Grain />
          <div className="book__head"><span className="mono ink">Copywork · {copywork.title}</span><PartDots part="writing" /></div>
          <div className="book__foot"><span className="big" style={{ fontSize: 84 }}>{copywork.bookPct}</span><span style={{ fontSize: 16 }}>% van het boek</span></div>
        </Tile>}

        {/* STUB: voice dictation is out of scope; the design shows this tile switched off. */}
        <Tile order={5} className="dictate">
          <span className="pad" style={{ width: 64, height: 64 }}><span className="dictate__led" /></span>
          <div className="dictate__text"><span className="mono ink">Dicteren · Nederlands</span><span className="caption">Komt later. Nu nog uit.</span></div>
        </Tile>
      </div>
    </div>
  );
}
