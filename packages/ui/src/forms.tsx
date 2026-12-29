"use client";
import {
  createContext,
  forwardRef,
  useContext,
  useId,
  type ChangeEventHandler,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";

type FieldState = {
  id: string;
  labelId: string;
  describedBy?: string;
  invalid: boolean;
  required?: boolean;
  disabled?: boolean;
};
const FieldContext = createContext<FieldState | null>(null);

type Messages = {
  /** Supporting text, linked with aria-describedby. */
  hint?: ReactNode;
  /** Shown under the control, linked with aria-describedby, and marks it invalid. */
  error?: ReactNode;
};
type FieldCopy = { messages?: MessageOverrides<"Field"> };
type ControlAttributes = {
  id?: string;
  required?: boolean;
  disabled?: boolean;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: ComponentPropsWithoutRef<"input">["aria-invalid"];
};

const present = (node: ReactNode) =>
  node != null && node !== false && node !== "";
const join = (...ids: (string | false | undefined)[]) =>
  ids.filter(Boolean).join(" ") || undefined;
const describe = (id: string, { hint, error }: Messages, optional?: boolean) =>
  join(
    optional && id + "-optional",
    present(hint) && id + "-hint",
    present(error) && id + "-error",
  );

/** Props set on the control win over the ones its Field provides. */
function useControl(props: ControlAttributes) {
  const field = useContext(FieldContext);
  const ownId = props.id != null && props.id !== field?.id;
  return {
    id: props.id ?? field?.id,
    required: props.required ?? field?.required,
    disabled: props.disabled ?? field?.disabled,
    "aria-describedby": join(props["aria-describedby"], field?.describedBy),
    "aria-invalid":
      props["aria-invalid"] ?? (field?.invalid ? true : undefined),
    // The label points at the Field's ID, so name a control with another ID here.
    "aria-labelledby":
      props["aria-labelledby"] ??
      (ownId && !props["aria-label"] ? field?.labelId : undefined),
  };
}
function LabelText({
  id,
  children,
  required,
  optional,
  messages,
}: FieldCopy & {
  id: string;
  children: ReactNode;
  required?: boolean;
  optional?: boolean;
}) {
  const { t } = useCopy("Field", english.Field, messages);
  return (
    <>
      {children}
      {required && <span aria-hidden="true"> *</span>}
      {optional && !required && (
        <span aria-hidden="true" className="nf-field-optional" id={id}>
          {t("optional")}
        </span>
      )}
    </>
  );
}
function FieldMessages({ id, hint, error }: Messages & { id: string }) {
  return (
    <>
      {present(hint) && (
        <div className="nf-field-hint" id={id + "-hint"}>
          {hint}
        </div>
      )}
      {present(error) && (
        <div className="nf-field-error" id={id + "-error"} role="alert">
          {error}
        </div>
      )}
    </>
  );
}

export type FieldProps = Omit<ComponentPropsWithoutRef<"div">, "children"> &
  Messages &
  FieldCopy & {
    label: ReactNode;
    /** ID given to the control. Generated when omitted. */
    controlId?: string;
    /** Marks the label and sets required on the control. */
    required?: boolean;
    /** Shows "Optional" beside the label. */
    optional?: boolean;
    disabled?: boolean;
    testId?: string;
    /** One TextInput, TextArea, Select, or a Checkbox or Switch without a label. */
    children: ReactNode;
  };
export function Field({
  label,
  hint,
  error,
  controlId,
  required,
  optional = false,
  disabled,
  messages,
  testId,
  className = "",
  children,
  ...rest
}: FieldProps) {
  const generated = useId();
  const id = controlId ?? generated;
  const isOptional = optional && !required;
  return (
    <div
      data-testid={testId}
      {...rest}
      data-nf-part="field"
      className={`nf-field ${className}`}
    >
      <label className="nf-field-label" htmlFor={id} id={id + "-label"}>
        <LabelText
          id={id + "-optional"}
          required={required}
          optional={isOptional}
          messages={messages}
        >
          {label}
        </LabelText>
      </label>
      <FieldContext.Provider
        value={{
          id,
          labelId: id + "-label",
          describedBy: describe(id, { hint, error }, isOptional),
          invalid: present(error),
          required,
          disabled,
        }}
      >
        {children}
      </FieldContext.Provider>
      <FieldMessages id={id} hint={hint} error={error} />
    </div>
  );
}

export type TextInputProps = ComponentPropsWithoutRef<"input"> & {
  testId?: string;
};
export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(
  function TextInput({ testId, className = "", type = "text", ...rest }, ref) {
    const control = useControl(rest);
    return (
      <input
        data-testid={testId}
        {...rest}
        {...control}
        ref={ref}
        type={type}
        data-nf-part="text-input"
        className={`nf-input ${className}`}
      />
    );
  },
);

export type TextAreaProps = ComponentPropsWithoutRef<"textarea"> & {
  /** Monospace text for code, configuration and address lists. */
  code?: boolean;
  testId?: string;
};
export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
  function TextArea(
    { testId, className = "", rows = 3, code = false, ...rest },
    ref,
  ) {
    const control = useControl(rest);
    return (
      <textarea
        data-testid={testId}
        {...rest}
        {...control}
        ref={ref}
        rows={rows}
        data-code={code || undefined}
        data-nf-part="text-area"
        className={`nf-input ${className}`}
      />
    );
  },
);

export type SelectProps = ComponentPropsWithoutRef<"select"> & {
  testId?: string;
};
export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select({ testId, className = "", ...rest }, ref) {
    const control = useControl(rest);
    return (
      <select
        data-testid={testId}
        {...rest}
        {...control}
        ref={ref}
        data-nf-part="select"
        className={`nf-input nf-select ${className}`}
      />
    );
  },
);

type ToggleProps = Omit<ComponentPropsWithoutRef<"input">, "type"> &
  Messages &
  FieldCopy & {
    /** Text beside the control. Omit it inside a Field or with an aria-label. */
    label?: ReactNode;
    /** Shows "Optional" beside the label. */
    optional?: boolean;
    testId?: string;
  };
const Toggle = forwardRef<HTMLInputElement, ToggleProps & { kind: string }>(
  function Toggle(
    {
      kind,
      label,
      hint,
      error,
      optional,
      messages,
      testId,
      className = "",
      ...rest
    },
    ref,
  ) {
    const generated = useId();
    const control = useControl(rest);
    const id = control.id ?? generated;
    const isOptional = optional && !control.required;
    const input = (
      <input
        data-testid={testId}
        {...rest}
        {...control}
        id={id}
        aria-describedby={join(
          control["aria-describedby"],
          present(label) && describe(id, { hint, error }, isOptional),
        )}
        aria-invalid={
          control["aria-invalid"] ??
          (present(label) && present(error) ? true : undefined)
        }
        ref={ref}
        type="checkbox"
        role={kind === "switch" ? "switch" : rest.role}
        data-nf-part={kind}
        className={`nf-${kind} ${className}`}
      />
    );
    if (!present(label)) return input;
    return (
      <div className="nf-choice" data-nf-part="choice">
        {input}
        <div>
          <label className="nf-choice-label" htmlFor={id}>
            <LabelText
              id={id + "-optional"}
              required={control.required}
              optional={isOptional}
              messages={messages}
            >
              {label}
            </LabelText>
          </label>
          <FieldMessages id={id} hint={hint} error={error} />
        </div>
      </div>
    );
  },
);

export type CheckboxProps = ToggleProps;
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox(props, ref) {
    return <Toggle {...props} ref={ref} kind="checkbox" />;
  },
);
export type SwitchProps = ToggleProps;
export const Switch = forwardRef<HTMLInputElement, SwitchProps>(
  function Switch(props, ref) {
    return <Toggle {...props} ref={ref} kind="switch" />;
  },
);

export type RadioOption = {
  value: string;
  label: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
};
export type RadioGroupProps = Omit<
  ComponentPropsWithoutRef<"fieldset">,
  "children" | "onChange" | "defaultValue" | "name" | "role"
> &
  Messages &
  FieldCopy & {
    label: ReactNode;
    /** Form field name, shared by every radio in the group. */
    name: string;
    options: RadioOption[];
    value?: string;
    defaultValue?: string;
    onChange?: ChangeEventHandler<HTMLInputElement>;
    required?: boolean;
    optional?: boolean;
    testId?: string;
  };
export const RadioGroup = forwardRef<HTMLFieldSetElement, RadioGroupProps>(
  function RadioGroup(
    {
      label,
      name,
      options,
      value,
      defaultValue,
      onChange,
      hint,
      error,
      required,
      optional = false,
      messages,
      testId,
      className = "",
      ...rest
    },
    ref,
  ) {
    const generated = useId();
    const id = rest.id ?? generated;
    const isOptional = optional && !required;
    return (
      <fieldset
        data-testid={testId}
        aria-labelledby={id + "-label"}
        {...rest}
        ref={ref}
        role="radiogroup"
        aria-required={required || undefined}
        aria-invalid={rest["aria-invalid"] ?? (present(error) || undefined)}
        aria-describedby={join(
          rest["aria-describedby"],
          describe(id, { hint, error }, isOptional),
        )}
        data-nf-part="radio-group"
        className={`nf-radio-group ${className}`}
      >
        <legend className="nf-field-label" id={id + "-label"}>
          <LabelText
            id={id + "-optional"}
            required={required}
            optional={isOptional}
            messages={messages}
          >
            {label}
          </LabelText>
        </legend>
        <FieldMessages id={id} hint={hint} />
        {options.map((option, index) => {
          const optionId = id + "-" + index;
          return (
            <div className="nf-choice" key={option.value}>
              <input
                type="radio"
                className="nf-radio"
                id={optionId}
                name={name}
                value={option.value}
                required={required}
                disabled={option.disabled}
                aria-describedby={describe(optionId, option)}
                onChange={onChange}
                {...(value !== undefined
                  ? { checked: value === option.value }
                  : { defaultChecked: defaultValue === option.value })}
              />
              <div>
                <label className="nf-choice-label" htmlFor={optionId}>
                  {option.label}
                </label>
                <FieldMessages id={optionId} hint={option.hint} />
              </div>
            </div>
          );
        })}
        <FieldMessages id={id} error={error} />
      </fieldset>
    );
  },
);
