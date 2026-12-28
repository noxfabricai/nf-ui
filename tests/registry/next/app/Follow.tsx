"use client";
import { LiveLogViewer, type LogSink } from "@/components/nf-ui/payload";

const subscribe = (sink: LogSink) => {
  sink.append([
    { id: "1", time: 0, level: "info", message: "Worker connected" },
  ]);
  return () => {};
};
export const Follow = () => <LiveLogViewer subscribe={subscribe} />;
