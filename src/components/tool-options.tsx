import type { ToolOptions, ToolSetting } from "@/lib/tool-settings";

export function ToolOptionsFields({ fields, options, busy, onChange }: {
  fields: readonly ToolSetting[];
  options: ToolOptions;
  busy: boolean;
  onChange: (name: string, value: string) => void;
}) {
  return (
    <fieldset className="tool-options" disabled={busy}>
      <legend>Settings</legend>
      {fields.filter((field) => !field.when || field.when[1].includes(options[field.when[0]])).map((field) => {
        const id = `option-${field.key}`;
        const value = options[field.key] ?? field.initial;
        return (
          <div className="tool-field" key={field.key}>
            <label htmlFor={id}>{field.label}</label>
            {field.type === "select" ? (
              <select id={id} value={value} onChange={(event) => onChange(field.key, event.target.value)}>
                {field.options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            ) : (
              <input id={id} type={field.type} value={value}
                min={field.type === "number" ? field.min : undefined} max={field.type === "number" ? field.max : undefined}
                step={field.type === "number" ? field.step : undefined}
                placeholder={field.type === "text" ? field.placeholder : undefined}
                aria-describedby={field.type === "text" && field.help ? `${id}-help` : undefined}
                maxLength={500} onChange={(event) => onChange(field.key, event.target.value)} />
            )}
            {field.type === "text" && field.help && <span className="muted" id={`${id}-help`}>{field.help}</span>}
          </div>
        );
      })}
    </fieldset>
  );
}
