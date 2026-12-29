"use client";

import { Field, FieldError, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { Textarea } from "@ui-sdk/react/textarea";

type Labels = {
  label: string;
  /** Shown when a required field is left empty. */
  missing?: string;
};

function Labelled({
  label,
  missing,
  children,
}: Labels & { children: React.ReactNode }) {
  return (
    <Field>
      <FieldLabel className="text-sm font-bold">{label}</FieldLabel>
      {children}
      {missing && (
        <FieldError match="valueMissing" className="text-sm">
          {missing}
        </FieldError>
      )}
    </Field>
  );
}

export function TextField({
  label,
  missing,
  ...props
}: Labels & React.ComponentProps<typeof Input>) {
  return (
    <Labelled label={label} missing={missing}>
      <Input required={missing !== undefined} {...props} />
    </Labelled>
  );
}

export function TextAreaField({
  label,
  missing,
  ...props
}: Labels & React.ComponentProps<typeof Textarea>) {
  return (
    <Labelled label={label} missing={missing}>
      <Textarea rows={3} required={missing !== undefined} {...props} />
    </Labelled>
  );
}

/** Options come straight from the `{ value: label }` maps in the catalog. */
export function SelectField({
  label,
  missing,
  options,
  ...props
}: Labels & {
  options: Record<string, string>;
  name: string;
  defaultValue?: string;
}) {
  const items = Object.entries(options).map(([value, text]) => ({
    value,
    label: text,
  }));
  return (
    <Labelled label={label} missing={missing}>
      <Select
        items={items}
        placeholder="Choose one"
        required={missing !== undefined}
        {...props}
      >
        <SelectTrigger className="pointer-coarse:text-base">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
              <SelectItemIndicator />
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Labelled>
  );
}
