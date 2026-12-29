"use client";
import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { Icon } from "./icon-button.js";
import { Button } from "./primitives.js";
import { TextArea, TextInput } from "./forms.js";

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: ReactNode; disabled?: boolean }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="nf-segments">
      {options.map((option) => (
        <Button
          key={option.value}
          size="small"
          aria-pressed={option.value === value}
          disabled={option.disabled}
          onClick={() => {
            if (option.value !== value) onChange(option.value);
          }}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}

/** Marking more lines than this adds nothing that people can act on. */
const maxMarks = 50;
/** A code field with line numbers. `errorLines` count from one. */
export const CodeArea = /* @__PURE__ */ forwardRef<
  HTMLTextAreaElement,
  Omit<ComponentPropsWithoutRef<"textarea">, "value"> & {
    value: string;
    errorLines?: number[];
  }
>(function CodeArea({ value, errorLines = [], ...rest }, ref) {
  const gutter = useRef<HTMLDivElement>(null);
  const count = value.split("\n").length;
  const marked = new Set(errorLines.slice(0, maxMarks));
  const numbers: ReactNode[] = [];
  let text = "";
  for (let line = 1; line <= count; line++) {
    if (!marked.has(line)) {
      text += line + "\n";
      continue;
    }
    numbers.push(text, <mark key={line}>{line + "\n"}</mark>);
    text = "";
  }
  const band = "linear-gradient(var(--nf-code-mark), var(--nf-code-mark))";
  return (
    <div className="nf-code">
      <div className="nf-code-gutter" aria-hidden="true" ref={gutter}>
        {numbers}
        {text}
      </div>
      <TextArea
        rows={10}
        spellCheck={false}
        {...rest}
        ref={ref}
        code
        wrap="off"
        value={value}
        aria-invalid={errorLines.length > 0 || rest["aria-invalid"]}
        style={
          marked.size
            ? {
                backgroundImage: [...marked].map(() => band).join(),
                backgroundPosition: [...marked]
                  .map((line) => `0 calc(8px + ${line - 1} * 18px)`)
                  .join(),
              }
            : undefined
        }
        onScroll={(e) => {
          gutter.current!.scrollTop = e.currentTarget.scrollTop;
        }}
      />
    </div>
  );
});

/** Edits a list of short values. It goes inside a Field, which names it. */
export function ChipInput({
  values,
  onChange,
  removeLabel,
}: {
  values: string[];
  onChange: (values: string[]) => void;
  removeLabel: (value: string) => string;
}) {
  const [text, setText] = useState("");
  const root = useRef<HTMLDivElement>(null),
    pressed = useRef(false);
  useEffect(() => {
    const press = (e: MouseEvent) => {
      pressed.current = e.type === "mousedown";
    };
    document.addEventListener("mousedown", press, true);
    document.addEventListener("mouseup", press, true);
    return () => {
      document.removeEventListener("mousedown", press, true);
      document.removeEventListener("mouseup", press, true);
    };
  }, []);
  function add(input: string) {
    const added = new Set(
      input
        .split(/[,\n]/)
        .map((part) => part.trim())
        .filter((part) => part && !values.includes(part)),
    );
    setText("");
    if (added.size) onChange([...values, ...added]);
  }
  return (
    <div className="nf-chips" ref={root}>
      {values.map((value, i) => (
        <span className="nf-chip-value" key={i}>
          <span>{value}</span>
          <button
            type="button"
            aria-label={removeLabel(value)}
            onClick={() => {
              root.current?.querySelector("input")?.focus();
              onChange(values.filter((_, j) => j !== i));
            }}
          >
            <Icon name="remove" />
          </button>
        </span>
      ))}
      <TextInput
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        value={text}
        onChange={(e) =>
          e.target.value.includes(",")
            ? add(e.target.value)
            : setText(e.target.value)
        }
        onPaste={(e) => {
          const pasted = e.clipboardData.getData("text");
          if (!/[,\n]/.test(pasted)) return;
          e.preventDefault();
          add(text + pasted);
        }}
        onBlur={() => {
          if (!text.trim()) return setText("");
          // A new chip can move the button that is being pressed, so wait
          // until the press ends. That is still before the click.
          if (pressed.current)
            document.addEventListener("mouseup", () => add(text), {
              once: true,
            });
          else add(text);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter") {
            e.preventDefault();
            add(text);
          } else if (e.key === "Backspace" && !text && values.length)
            onChange(values.slice(0, -1));
        }}
      />
    </div>
  );
}
