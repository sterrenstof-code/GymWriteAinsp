import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { Grain, GrainFilter } from "./components/Grain";
import { SideRail, type Page } from "./components/SideRail";
import { Tile } from "./components/Tile";
import { toDay } from "./lib/day";
import { useNow } from "./lib/useNow";
import { useMotionPresets } from "./motion/presets";
import { AinspScreen } from "./screens/AinspScreen";
import { GymScreen } from "./screens/GymScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { WritingScreen } from "./screens/WritingScreen";
import { useAppStore } from "./store/useAppStore";

export function App() {
  const today = toDay(useNow());
  const { view, loadError, saveFailed, actions } = useAppStore(today);
  const presets = useMotionPresets();
  const [page, setPage] = useState<Page>("home");
  const [playing, setPlaying] = useState(false);

  const navigate = (next: Page) => {
    void actions.flush();
    setPage(next);
  };
  const goHome = () => navigate("home");
  // STUB: there is no audio yet. Playing only animates the rail and the track block.
  const playback = { playing, onTogglePlay: () => setPlaying((p) => !p) };

  return (
    <div className="app">
      <div className={`backdrop backdrop--${page}`} aria-hidden="true"><Grain /></div>
      <GrainFilter />
      {loadError && (
        <Tile className="load-error" role="alert">
          <span className="load-error__title">De gegevens konden niet worden geopend.</span>
          <span className="caption">{loadError}</span>
        </Tile>
      )}
      {view && !loadError && (
        <>
          <SideRail page={page} onNavigate={navigate} profile={view.profile} track={view.board?.track ?? null} {...playback} />
          <AnimatePresence mode="wait">
            <motion.main key={page} className="main" {...presets.page}>
              {page === "home" && <HomeScreen view={view} onNavigate={navigate} />}
              {page === "gym" && (
                <GymScreen
                  key={today}
                  gym={view.gym}
                  profile={view.profile}
                  onValue={actions.logSetValue}
                  onToggle={actions.tickSet}
                  onFinish={() => { void actions.setSessionFinished(true); goHome(); }}
                  onKeepDraft={() => { void actions.setSessionFinished(false); goHome(); }}
                  onPlan={(date, workoutId) => void actions.planGymDay(date, workoutId)}
                  onWeek={(offset) => void actions.showGymWeek(offset)}
                />
              )}
              {page === "writing" && (
                <WritingScreen
                  writing={view.writing}
                  profile={view.profile}
                  saveFailed={saveFailed}
                  onBody={actions.setBody}
                  onTitle={actions.setTitle}
                  onTyped={actions.setCopywork}
                  onOpen={actions.openDocument}
                  onCreate={actions.createDocument}
                />
              )}
              {page === "ainsp" && view.board && (
                <AinspScreen board={view.board} onHome={goHome} onReady={(ready) => { void actions.setBoardReady(ready); if (ready) goHome(); }} {...playback} />
              )}
            </motion.main>
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
