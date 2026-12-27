import {
  Checkbox,
  Field,
  RadioGroup,
  Select,
  Switch,
  TextArea,
  TextInput,
} from "@noxfabric/ui";

type Values = Record<string, string>;
/** Uncontrolled native controls, shared by both routers. */
export function EndpointFields({
  errors = {},
  values = {},
}: {
  errors?: Values;
  values?: Values;
}) {
  return (
    <>
      <Field label="Name" error={errors.name} required>
        <TextInput name="name" defaultValue={values.name} />
      </Field>
      <Field
        label="Endpoint URL"
        hint="Events are sent here as POST requests."
        error={errors.url}
        required
      >
        <TextInput name="url" type="url" defaultValue={values.url} />
      </Field>
      <Field label="Region">
        <Select name="region" defaultValue={values.region ?? "eu-west"}>
          <option value="eu-west">Europe West</option>
          <option value="us-east">US East</option>
        </Select>
      </Field>
      <Field label="Notes" optional>
        <TextArea name="notes" defaultValue={values.notes} />
      </Field>
      <RadioGroup
        label="Plan"
        name="plan"
        defaultValue={values.plan}
        error={errors.plan}
        required
        options={[
          { value: "team", label: "Team" },
          { value: "business", label: "Business", hint: "Adds audit logs." },
        ]}
      />
      <Switch
        name="retries"
        label="Retry failed deliveries"
        defaultChecked={!values.name || !!values.retries}
      />
      <Checkbox
        name="terms"
        label="I accept the delivery terms"
        error={errors.terms}
        defaultChecked={!!values.terms}
        required
      />
    </>
  );
}
