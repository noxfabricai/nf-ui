import React, { useEffect, useRef, useState } from "react";
import { GitPullRequestArrow, Mail, Pause, Play, RotateCcw, Waypoints } from "lucide-react";
import { Inspect, Review, Trace } from "./scenes.jsx";

/** The first enabled control in the scene whose text or label has the words. */
const control =
  (words, within = "") =>
  (scene) =>
    [...scene.querySelectorAll(`${within} :is(button, summary, label, input)`)].find(
      (node) =>
        !node.disabled &&
        !node.querySelector("input:disabled") &&
        (node.getAttribute("aria-label") ?? node.textContent).includes(words),
    );
const failedRow = (scene) =>
  [...scene.querySelectorAll("tr")]
    .find((row) => row.textContent.includes("msg_481"))
    ?.querySelector("button");

const newTimeout = (scene) =>
  [...scene.querySelectorAll("tbody *")].find((node) => node.textContent === "8000");

/*
 * Each step finds one real control, then clicks it or types into it. A step
 * with "look" only points at something. "say" is the caption, and "hold" is the
 * time to read the result.
 */
const chapters = [
  {
    id: "inspect",
    title: "Inspect",
    Scene: Inspect,
    Icon: Mail,
    place: "Messages",
    summary:
      "One webhook failed. Open the message, read what was sent, then expand the response of the second attempt. The error is upstream_timeout, in request req_9F2.",
    components: ["MessageInspector", "EventTimeline", "JSONInspector"],
    steps: [
      { find: failedRow, say: "Open the failed message", hold: 1300 },
      { find: control("Webhook #2"), say: "Select the second webhook attempt", hold: 1500 },
      { find: control("message Object"), say: "Read the payload that was sent", hold: 1500 },
      { find: control("Webhooks", "[role=tablist]"), say: "Go to the webhook attempts", hold: 1000 },
      { find: control("#2 · HTTP 504"), say: "Expand the response and its request ID", hold: 1500 },
      { find: control("error Object", "details[open]"), say: "The endpoint timed out", hold: 3200 },
    ],
  },
  {
    id: "trace",
    title: "Trace",
    Scene: Trace,
    Icon: Waypoints,
    place: "Traces",
    summary:
      "Follow the same request. One span fills the whole 3,000 ms limit. The logs name the setting, TIMEOUT_MS, and show that the endpoint can take 4,180 ms.",
    components: ["TraceWaterfall", "LiveLogViewer", "JSONInspector"],
    steps: [
      { find: control("POST /hooks/mail"), say: "Select the span that takes all the time", hold: 2200 },
      { find: control("Logs", "[role=tablist]"), say: "Go to the logs of this request", hold: 1400 },
      { find: control("Search logs"), type: "timeout", say: "Search for the timeout", hold: 1200 },
      { find: control("timeout after", ".nf-log"), say: "Open the record with the setting", hold: 3200 },
    ],
  },
  {
    id: "review",
    title: "Review a fix",
    Scene: Review,
    Icon: GitPullRequestArrow,
    place: "Changes",
    summary:
      "Compare the configuration before and after. The timeout goes to 8,000 ms and the secret stays masked. Check the plan, then approve it. The approval is simulated, and nothing is deployed.",
    components: ["DiffViewer", "ChangePreview"],
    steps: [
      { find: newTimeout, look: true, say: "Compare the old and the new timeout", hold: 2400 },
      { find: control("Preview changes"), say: "Ask for the change plan", hold: 1500 },
      { find: control("I reviewed this plan"), say: "Confirm the plan was read", hold: 900 },
      { find: control("Approve"), say: "Approve it. This is a simulation", hold: 3200 },
    ],
  },
];

const glide = 850;
const setValue = (input, value) => {
  // React follows the value setter of the element, so use the native one.
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
};
/**
 * Scrolls the scene, never the page, and returns where the pointer goes.
 * "reveal" makes room for what the last step of a chapter opened.
 */
function aim(scene, target, smooth, reveal) {
  const box = scene.getBoundingClientRect();
  const scale = scene.offsetWidth / box.width;
  const rect = target.getBoundingClientRect();
  const top = (rect.top - box.top) * scale;
  const height = rect.height * scale;
  const limit = scene.scrollHeight - scene.clientHeight;
  // Leave room below the control for what it opens.
  const rest = scene.clientHeight * (reveal ? 0.08 : 0.4);
  const wanted = Math.max(0, Math.min(limit, scene.scrollTop + top - rest));
  const inView = top > 40 && top + height < scene.clientHeight * 0.7;
  const next = reveal
    ? Math.max(scene.scrollTop, wanted)
    : inView
      ? scene.scrollTop
      : wanted;
  const moved = next - scene.scrollTop;
  scene.scrollTo({ top: next, behavior: smooth ? "smooth" : "instant" });
  return {
    x: (rect.left - box.left) * scale + Math.min(rect.width * scale * 0.5, 90) + scene.offsetLeft,
    y: top - moved + height * 0.55 + scene.offsetTop,
  };
}

export function Walkthrough() {
  const [chapter, setChapter] = useState(0),
    // A new run mounts the components again, so that every replay is the same.
    [run, setRun] = useState(0),
    [at, setAt] = useState(0),
    [mode, setMode] = useState("idle"),
    [pointer, setPointer] = useState(null),
    [pressed, setPressed] = useState(false),
    [visible, setVisible] = useState(false);
  const scene = useRef(null),
    frame = useRef(null),
    done = useRef(""),
    calm = useRef(false);
  const { steps, Scene } = chapters[chapter];
  const finished = at >= steps.length;

  function begin(next, nextMode) {
    setChapter(next);
    setRun((n) => n + 1);
    setAt(0);
    setPointer(null);
    setPressed(false);
    setMode(nextMode);
  }
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const small = matchMedia("(max-width: 760px)");
    calm.current = reduced.matches || small.matches;
    // Without motion, the first chapter shows its result right away.
    setMode(calm.current ? "settle" : "play");
    const update = () => {
      calm.current = reduced.matches || small.matches;
      if (reduced.matches) setMode((old) => (old === "play" ? "pause" : old));
    };
    reduced.addEventListener("change", update);
    small.addEventListener("change", update);
    let near = false;
    const show = () => setVisible(near && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        show();
      },
      { threshold: 0.3 },
    );
    observer.observe(frame.current);
    document.addEventListener("visibilitychange", show);
    return () => {
      reduced.removeEventListener("change", update);
      small.removeEventListener("change", update);
      observer.disconnect();
      document.removeEventListener("visibilitychange", show);
    };
  }, []);
  useEffect(() => {
    scene.current.scrollTop = 0;
  }, [chapter, run]);

  // One step at a time. Leaving the page or pausing drops the pending timer.
  useEffect(() => {
    if (mode !== "play" || !visible) return;
    let timer;
    const later = (ms, next) => {
      timer = setTimeout(next, ms);
    };
    const step = steps[at];
    const key = [chapter, run, at].join();
    const next = () => setAt(at + 1);
    function act(target) {
      if (!step.type) {
        if (!step.look) target.click();
        done.current = key;
        return later(120, () => {
          if (at === steps.length - 1 && target.isConnected)
            setPointer(aim(scene.current, target, !calm.current, true));
          later(step.hold, next);
        });
      }
      const typed = target.value.length;
      if (typed === step.type.length) {
        done.current = key;
        return later(step.hold, next);
      }
      setValue(target, step.type.slice(0, typed + 1));
      later(110, () => act(target));
    }
    function move(tries) {
      const target = step.find(scene.current);
      if (!target) return tries ? later(100, () => move(tries - 1)) : next();
      setPointer(aim(scene.current, target, !calm.current));
      later(glide, () => {
        if (step.look) return act(target);
        setPressed(true);
        later(160, () => {
          setPressed(false);
          act(target);
        });
      });
    }
    if (!step) {
      if (chapter + 1 < chapters.length) begin(chapter + 1, "play");
      else setMode("pause");
    } else if (done.current === key) later(step.hold, next);
    else later(at ? 0 : 900, () => move(30));
    return () => {
      clearTimeout(timer);
      setPressed(false);
    };
  }, [mode, visible, chapter, run, at]);

  // Goes to the result of a chapter without a pointer or a delay.
  useEffect(() => {
    if (mode !== "settle") return;
    let live = true;
    (async () => {
      for (const step of steps) {
        let target;
        for (let tries = 0; live && !target && tries < 40; tries++) {
          await new Promise((resolve) => setTimeout(resolve, 50));
          target = live && step.find(scene.current);
        }
        if (!live) return;
        if (!target) continue;
        aim(scene.current, target, false);
        if (step.type) setValue(target, step.type);
        else if (!step.look) target.click();
        await new Promise((resolve) => setTimeout(resolve, 50));
        if (!live) return;
        if (step === steps.at(-1) && target.isConnected)
          aim(scene.current, target, false, true);
      }
      setAt(steps.length);
      setMode("pause");
    })();
    return () => {
      live = false;
    };
  }, [mode, chapter, run]);

  const playing = mode === "play";
  const last = chapter === chapters.length - 1;
  function toggle() {
    if (playing) setMode("pause");
    else if (finished) begin(last ? 0 : chapter + 1, "play");
    else setMode("play");
  }
  return (
    <>
      <div className="chapters" role="group" aria-label="Walkthrough chapters">
        {chapters.map(({ id, title }, i) => (
          <button
            type="button"
            key={id}
            aria-pressed={i === chapter}
            onClick={() => begin(i, calm.current ? "settle" : "play")}
          >
            {title}
            <i
              style={{
                "--done": i === chapter ? Math.min(1, at / steps.length) : 0,
              }}
            />
          </button>
        ))}
      </div>
      <div className="frame" ref={frame} data-mode={mode} inert aria-hidden="true">
        <div className="frame-head">
          <strong>Relay</strong>
          <span>production</span>
          <em>Sample data</em>
        </div>
        <div className="frame-rail">
          {chapters.map(({ id, place, Icon }, i) => (
            <span key={id} data-active={i === chapter || undefined}>
              <Icon />
              {place}
            </span>
          ))}
        </div>
        <div className="scene" ref={scene}>
          <Scene key={chapter + "-" + run} />
        </div>
        {pointer && (
          <svg
            className="pointer"
            data-pressed={pressed || undefined}
            viewBox="0 0 24 24"
            style={{ transform: `translate(${pointer.x}px, ${pointer.y}px)` }}
          >
            <circle cx="3" cy="3" r="12" />
            <path d="M3 3v16.5l4.4-4 2.8 6.3 3-1.3-2.8-6.2h6.1Z" />
          </svg>
        )}
      </div>
      <div className="player">
        <button type="button" className="nf-button" onClick={toggle}>
          {playing ? <Pause /> : <Play />}
          {playing ? "Pause" : finished && !last ? "Play next chapter" : "Play"}
        </button>
        <button type="button" className="nf-button" onClick={() => begin(chapter, "play")}>
          <RotateCcw />
          Replay
        </button>
        <p>{steps[Math.min(at, steps.length - 1)].say}</p>
      </div>
      <div className="chapter-notes">
        {chapters.map(({ id, title, summary, components }, i) => (
          <div key={id} data-active={i === chapter || undefined}>
            <h3>{title}</h3>
            <p>{summary}</p>
            <ul>
              {components.map((name) => (
                <li key={name}>
                  <a href={"./reference.html#" + name}>{name}</a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}
