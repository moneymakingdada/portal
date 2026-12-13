import { useId, useState } from "react";

const SAVED = "__saved";

/**
 * "Start from a template": choose an industry, then a ready-made wording. `onPick({ body, label })` gets the
 * wording; the form decides what to do with it. `saved` is the organization's own library-sourced templates.
 */
export default function TemplatePicker({ industries, saved = [], onPick }) {
  const id = useId();
  const [industry, setIndustry] = useState("");
  const [choice, setChoice] = useState("");

  if (industries.length === 0 && saved.length === 0) return null;

  const current = industries.find((i) => i.id === industry);
  const options = industry === SAVED
    ? [{ id: "saved", name: "Saved templates", templates: saved.map((t) => ({ id: String(t.id), name: t.name, body: t.body })) }]
    : current?.categories ?? [];

  function choose(value) {
    setChoice(value);
    for (const group of options) {
      const found = group.templates.find((t) => t.id === value);
      if (found) { onPick({ body: found.body, label: found.name }); return; }
    }
  }

  return (
    <div className="tplpick compose__row">
      <div className="field">
        <label className="field__label" htmlFor={`${id}-industry`}>Start from a template</label>
        <select id={`${id}-industry`} className="field__input" value={industry}
          onChange={(e) => { setIndustry(e.target.value); setChoice(""); }}>
          <option value="">Choose an industry…</option>
          {saved.length > 0 && <option value={SAVED}>My saved templates</option>}
          {industries.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-template`}>Template</label>
        <select id={`${id}-template`} className="field__input" value={choice} disabled={!industry}
          onChange={(e) => choose(e.target.value)}>
          <option value="">{industry ? "Choose a message…" : "Pick an industry first"}</option>
          {options.map((group) => (
            <optgroup key={group.id} label={group.name}>
              {group.templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
    </div>
  );
}
