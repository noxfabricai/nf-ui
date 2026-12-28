import "./index.css";
import "@/components/nf-ui/styles.css";
import { DiffViewer } from "@/components/nf-ui/configuration";
import { Field, TextInput } from "@/components/nf-ui/forms";
import { Notice, Panel } from "@/components/nf-ui/layout";
import { ChartPanel } from "@/components/nf-ui/metrics";
import {
  Button,
  Metric,
  StatusIndicator,
  Theme,
} from "@/components/nf-ui/primitives";
import { DataTable } from "@/components/nf-ui/table";
import { TraceWaterfall } from "@/components/nf-ui/traces";
import { render, type Parts } from "./Sample";

render({
  Button,
  ChartPanel,
  DataTable,
  DiffViewer,
  Field,
  Metric,
  Notice,
  Panel,
  StatusIndicator,
  TextInput,
  Theme,
  TraceWaterfall,
} as unknown as Parts);
