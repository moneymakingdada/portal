import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { EmptyState, ErrorNote, Loading, PageHeader, TextField } from "../../components/ui";
import { api, fieldError } from "../../lib/api";
import { findBlanks, splitBlanks, sourceLabel, useTemplateLibrary } from "../../lib/templates";
import { useApi } from "../../lib/useApi";

const CATEGORY_LABELS = {
  thank_you: "Thank you", birthday: "Birthday", holiday: "Holiday", welcome: "Welcome", custom: "Custom",
};
const CATEGORY_HINTS = {
  thank_you: "Sent after a purchase, or any time you want to say thanks.",
  birthday: "Sent automatically on a customer's birthday, if you turn that on from Customers.",
  holiday: "For Christmas, Eid, New Year, or any seasonal greeting you send out.",
  welcome: "Sent to a new customer the first time you do business with them.",
  custom: "The starting text for one-off messages that don't fit another category.",
};
const ORDER = ["thank_you", "birthday", "holiday", "welcome", "custom"];

/** Text with each [blank] marked, so it is obvious what still has to be filled in before sending. */
function Wording({ text, blanks, className }) {
  return (
    <p className={className}>
      {splitBlanks(text, blanks).map((part, i) =>
        part.blank ? <mark key={i} className="blank">{part.text}</mark> : <span key={i}>{part.text}</span>)}
    </p>
  );
}

function TemplateCard({ entry, blanks, industries, birthdayOverride, onSaved, onReset, onBirthday }) {
  const fromLibrary = Boolean(entry.source);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(entry.name);
  const [body, setBody] = useState(entry.body);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const fieldId = `body-${entry.id ?? entry.category}`;
  const hasBlanks = findBlanks(entry.body, blanks).length > 0;

  async function toggleBirthday(on) {
    setBusy(true);
    setError(null);
    try {
      await onBirthday(on ? entry : null);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const saved = entry.is_suggested
        ? await api.post("/templates", { category: entry.category, name, body, is_default: true })
        : await api.patch(`/templates/${entry.id}`, { name, body });
      setEditing(false);
      onSaved(saved);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    setName(entry.name);
    setBody(entry.body);
    setEditing(false);
    setError(null);
  }

  const title = fromLibrary ? entry.name : CATEGORY_LABELS[entry.category];
  const path = fromLibrary ? sourceLabel(entry.source, industries) : null;

  return (
    <article className="tplcard">
      <div className="tplcard__head">
        <div>
          <h3 className="tplcard__title">{title}</h3>
          {fromLibrary
            ? <p className="tplcard__hint">{path ? `From the library · ${path}` : "From the library"}</p>
            : <p className="tplcard__hint">{CATEGORY_HINTS[entry.category]}</p>}
        </div>
        {entry.used_for_birthday
          ? <span className="badge badge--ok">Birthday message</span>
          : (
            <span className={`badge badge--plain${entry.is_suggested ? "" : " badge--ok"}`}>
              {entry.is_suggested ? "Suggested" : "Your template"}
            </span>
          )}
      </div>

      {editing ? (
        <form className="tplcard__form" onSubmit={save} noValidate>
          <TextField label="Internal name" name="name" value={name} onChange={(e) => setName(e.target.value)}
            error={fieldError(error, "name")} />
          <div className="field">
            <label className="field__label" htmlFor={fieldId}>Message</label>
            <textarea id={fieldId} className="field__input tplcard__textarea" rows={3}
              maxLength={480} value={body} onChange={(e) => setBody(e.target.value)} />
            <p className="field__hint">
              Use {"{customer_name}"}, {"{first_name}"}, {"{business_name}"} and {"{amount}"}: they're filled in when a message sends.
              {fromLibrary && " Anything in [square brackets] is a blank for you to fill in when you send."}
            </p>
            {fieldError(error, "body") && <p className="field__error">{fieldError(error, "body")}</p>}
          </div>
          <div className="tplcard__actions">
            <button type="submit" className="btn btn--forest btn--small" disabled={busy || !body.trim()}>
              {busy ? "Saving…" : "Save"}
            </button>
            <button type="button" className="btn btn--outline btn--small" onClick={cancel} disabled={busy}>Cancel</button>
          </div>
          {error && error.code !== "validation_error" && <div className="notice notice--error" role="alert">{error.message}</div>}
        </form>
      ) : (
        <>
          <Wording className="tplcard__body" text={entry.body} blanks={blanks} />
          {birthdayOverride && entry.category === "birthday" && (
            <p className="field__hint">Not being sent right now: “{birthdayOverride}” from the library is your automatic birthday message.</p>
          )}
          <div className="tplcard__actions">
            <button type="button" className="btn btn--outline btn--small" onClick={() => setEditing(true)}>
              {entry.is_suggested ? "Customize" : "Edit"}
            </button>
            {!entry.is_suggested && (
              <button type="button" className="btn btn--link" onClick={() => onReset(entry)}>
                {fromLibrary ? "Delete" : "Reset to suggested"}
              </button>
            )}
            {fromLibrary && (entry.used_for_birthday
              ? <button type="button" className="btn btn--link" onClick={() => toggleBirthday(false)} disabled={busy}>Stop using for birthdays</button>
              : !hasBlanks && <button type="button" className="btn btn--link" onClick={() => toggleBirthday(true)} disabled={busy}>Use for birthdays</button>)}
          </div>
          {fromLibrary && hasBlanks && (
            <p className="field__hint">Birthday messages go out by themselves, so a message with blanks can't be used for them.</p>
          )}
          {error && !editing && <div className="notice notice--error" role="alert">{error.message}</div>}
        </>
      )}
    </article>
  );
}

function LibraryCard({ item, blanks, saved, onSave }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await onSave(item);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="tplcard">
      <div className="tplcard__head">
        <h4 className="tplcard__title">{item.name}</h4>
        {saved && <span className="tplcard__saved">Saved ✓</span>}
      </div>
      <Wording className="tplcard__body" text={item.body} blanks={blanks} />
      <div className="tplcard__actions">
        {saved
          ? <span className="field__hint">Find it under Your templates to edit it.</span>
          : (
            <button type="button" className="btn btn--outline btn--small" onClick={save} disabled={busy}>
              {busy ? "Saving…" : "Save to my templates"}
            </button>
          )}
      </div>
      {error && <div className="notice notice--error" role="alert">{error.message}</div>}
    </article>
  );
}

function Library({ library, savedSources, onSave }) {
  const { industries, blanks } = library;
  const [industryId, setIndustryId] = useState("");
  const [query, setQuery] = useState("");
  const activeId = industryId || industries[0]?.id;
  const q = query.trim().toLowerCase();

  const groups = useMemo(() => {
    if (q) {
      return industries
        .map((industry) => ({
          industry,
          categories: industry.categories
            .map((c) => ({ ...c, templates: c.templates.filter((t) => `${t.name} ${t.body} ${c.name}`.toLowerCase().includes(q)) }))
            .filter((c) => c.templates.length > 0),
        }))
        .filter((g) => g.categories.length > 0);
    }
    const industry = industries.find((i) => i.id === activeId);
    return industry ? [{ industry, categories: industry.categories }] : [];
  }, [industries, activeId, q]);

  if (industries.length === 0) return <Loading />;

  return (
    <>
      <div className="libhead">
        <div className="field libsearch">
          <label className="field__label" htmlFor="lib-search">Search the library</label>
          <input id="lib-search" type="search" className="field__input" placeholder="Try “reminder” or “delivery”"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {!q && (
          <div className="industries" role="group" aria-label="Industries">
            {industries.map((industry) => (
              <button key={industry.id} type="button" className="industry" aria-pressed={industry.id === activeId}
                onClick={() => setIndustryId(industry.id)}>
                {industry.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {groups.length === 0 && <EmptyState title="No match">Try another word, or browse by industry.</EmptyState>}
      {groups.map(({ industry, categories }) => (
        <section key={industry.id} className="libgroup" aria-labelledby={`lib-${industry.id}`}>
          <h2 id={`lib-${industry.id}`} className="libgroup__title">{industry.name}</h2>
          <p className="libgroup__sub">{industry.description}</p>
          {categories.map((category) => (
            <div key={category.id} className="libsection">
              <h3 className="libsection__title">{category.name}</h3>
              <div className="tplgrid">
                {category.templates.map((item) => (
                  <LibraryCard key={item.id} item={item} blanks={blanks} saved={savedSources.has(item.id)} onSave={onSave} />
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}

export default function Templates() {
  const { data, error, loading, reload } = useApi("/templates");
  const library = useTemplateLibrary();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "library" ? "library" : "mine";
  const setTab = (value) => setParams(value === "library" ? { tab: "library" } : {}, { replace: true });

  async function handleReset(entry) {
    const message = entry.source
      ? "Delete this template? Messages you already sent aren't affected."
      : "Reset this to the suggested text? Your version will be deleted.";
    if (!window.confirm(message)) return;
    await api.delete(`/templates/${entry.id}`);
    reload();
  }

  async function setBirthday(entry) {
    await api.patch("/settings", { birthday_template: entry ? entry.id : null });
    reload();
  }

  async function saveFromLibrary(item) {
    await api.post("/templates", { category: "custom", name: item.name, body: item.body, source: item.id });
    reload();
  }

  const all = data?.results ?? [];
  const core = all.filter((t) => !t.source).sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category));
  const fromLibrary = all.filter((t) => t.source);
  const savedSources = new Set(fromLibrary.map((t) => t.source));
  const birthdayOverride = fromLibrary.find((t) => t.used_for_birthday)?.name ?? null;

  return (
    <>
      <PageHeader title="Templates">
        The wording for your messages. Start from the everyday ones, or browse ready-made messages for your kind of
        business and save the ones you like.
      </PageHeader>

      <div className="tabs" role="tablist" aria-label="Templates">
        <button type="button" role="tab" id="tab-mine" className="tab" aria-selected={tab === "mine"}
          aria-controls="panel-mine" onClick={() => setTab("mine")}>
          Your templates{fromLibrary.length > 0 && <span className="tab__count">{fromLibrary.length} saved</span>}
        </button>
        <button type="button" role="tab" id="tab-library" className="tab" aria-selected={tab === "library"}
          aria-controls="panel-library" onClick={() => setTab("library")}>
          Library by industry
        </button>
      </div>

      {error && <ErrorNote error={error} onRetry={reload} />}

      {tab === "mine" && (
        <div role="tabpanel" id="panel-mine" aria-labelledby="tab-mine">
          {!data && loading && <Loading />}
          {data && core.length === 0 && <EmptyState title="Nothing here yet" />}
          {core.length > 0 && (
            <section aria-labelledby="everyday-title">
              <h2 id="everyday-title" className="libsection__title">Everyday messages</h2>
              <p className="libsection__sub">Every kind ships with a suggestion you can send as it is, or customize to sound like you.</p>
              <div className="tplgrid">
                {core.map((entry) => (
                  <TemplateCard key={entry.id ?? entry.category} entry={entry} blanks={library.blanks}
                    industries={library.industries} birthdayOverride={birthdayOverride}
                    onSaved={reload} onReset={handleReset} onBirthday={setBirthday} />
                ))}
              </div>
            </section>
          )}
          {data && (
            <section className="libgroup" aria-labelledby="saved-title">
              <h2 id="saved-title" className="libsection__title">Saved from the library</h2>
              {fromLibrary.length === 0 ? (
                <EmptyState title="Nothing saved yet"
                  action={<button type="button" className="btn btn--outline btn--small" onClick={() => setTab("library")}>Browse the library</button>}>
                  Pick wording for your kind of business, such as order updates, appointment reminders or fee notices, and it will show up here.
                </EmptyState>
              ) : (
                <div className="tplgrid">
                  {fromLibrary.map((entry) => (
                    <TemplateCard key={entry.id} entry={entry} blanks={library.blanks}
                      industries={library.industries} onSaved={reload} onReset={handleReset} onBirthday={setBirthday} />
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {tab === "library" && (
        <div role="tabpanel" id="panel-library" aria-labelledby="tab-library">
          <Library library={library} savedSources={savedSources} onSave={saveFromLibrary} />
        </div>
      )}
    </>
  );
}
