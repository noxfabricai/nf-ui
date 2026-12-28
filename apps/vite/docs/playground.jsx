import React, { useMemo, useState } from "react";
import {
  Button,
  Checkbox,
  DiffViewer,
  Field,
  LiveLogViewer,
  Select,
  TextArea,
  Theme,
  TraceWaterfall,
} from "@noxfabric/ui";
import { ArrowRight } from "lucide-react";
import { Code } from "./code.jsx";
import { playgrounds, readData } from "./playground-data.js";

const json = (data) => JSON.stringify(data, null, 2);

function Logs({ data, live }) {
  const subscribe = useMemo(
    () => (sink) => {
      sink.append(data);
      if (!live || !data.length) return () => {};
      let sent = 0;
      const timer = setInterval(
        () =>
          sink.append([
            {
              ...data[sent % data.length],
              id: "live-" + sent++,
              time: Date.now(),
            },
          ]),
        1000,
      );
      return () => clearInterval(timer);
    },
    [data, live],
  );
  // A new key drops the records of the previous sample.
  const [key, setKey] = useState({ subscribe, n: 0 });
  if (key.subscribe !== subscribe) setKey({ subscribe, n: key.n + 1 });
  return <LiveLogViewer key={key.n} subscribe={subscribe} />;
}
const views = {
  LiveLogViewer: Logs,
  TraceWaterfall: ({ data }) => <TraceWaterfall spans={data} />,
  DiffViewer: ({ data }) => (
    <DiffViewer before={data.before} after={data.after} />
  ),
};

function Playground({ playground }) {
  const { samples, component, hint, stream } = playground;
  const [sample, setSample] = useState(0),
    [text, setText] = useState(() => json(samples[0].data)),
    [data, setData] = useState(samples[0].data),
    [error, setError] = useState(""),
    [theme, setTheme] = useState("system"),
    [density, setDensity] = useState("comfortable"),
    [live, setLive] = useState(false);
  const View = views[component];
  const code = useMemo(
    () => playground.code({ data, live, theme, density }),
    [playground, data, live, theme, density],
  );
  function choose(index) {
    setSample(index);
    setText(json(samples[index].data));
    setData(samples[index].data);
    setError("");
  }
  function edit(next) {
    setText(next);
    const result = readData(playground, next);
    setError(result.error ?? "");
    // The preview keeps the last data that worked.
    if (!result.error) setData(result.data);
  }
  return (
    <div className="playground">
      <div className="playground-options">
        <Field label="Sample">
          <Select value={sample} onChange={(e) => choose(+e.target.value)}>
            {samples.map(({ name }, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Theme">
          <Select value={theme} onChange={(e) => setTheme(e.target.value)}>
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </Select>
        </Field>
        <Field label="Density">
          <Select value={density} onChange={(e) => setDensity(e.target.value)}>
            <option value="comfortable">Comfortable</option>
            <option value="compact">Compact</option>
          </Select>
        </Field>
        {stream && (
          <Checkbox
            label="Keep sending records"
            checked={live}
            onChange={(e) => setLive(e.target.checked)}
          />
        )}
      </div>
      <Theme theme={theme} density={density} className="playground-view">
        <View data={data} live={live} />
      </Theme>
      <Field label="Data" hint={hint} error={error || undefined}>
        <TextArea
          className="playground-data"
          rows={10}
          spellCheck={false}
          value={text}
          onChange={(e) => edit(e.target.value)}
        />
      </Field>
      <div>
        <Button size="small" onClick={() => choose(sample)}>
          Reset data
        </Button>
      </div>
      <h3>Code</h3>
      <Code text={code} label={component + " example code"} />
    </div>
  );
}

export function PlaygroundLinks() {
  return (
    <div className="playground-links">
      {playgrounds.map(({ id, title, summary }) => (
        <a key={id} href={"#" + id}>
          <strong>
            {title} <ArrowRight />
          </strong>
          <span>{summary}</span>
        </a>
      ))}
    </div>
  );
}
export function PlaygroundSections() {
  return playgrounds.map((playground) => (
    <section id={playground.id} key={playground.id}>
      <small>PLAYGROUNDS</small>
      <h2>{playground.title}</h2>
      <p>
        {playground.description} See the{" "}
        <a href={"#" + playground.component}>props of {playground.component}</a>
        .
      </p>
      <Playground playground={playground} />
    </section>
  ));
}
