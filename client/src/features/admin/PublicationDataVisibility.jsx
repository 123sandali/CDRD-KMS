import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import api from '../../api/axios';
import { useAuth } from '../../context/useAuth';
import { useToast } from '../../context/useToast';
import AdminNavigation from './AdminNavigation';
import AttachmentInfo from '../publications/AttachmentInfo';
import AttachmentActions from '../publications/AttachmentActions';
import PublicationStatus from '../publications/PublicationStatus';
import { attachmentVisibilityOptions } from '../publications/attachmentVisibility';

const endpoint = '/admin/publication-data-visibility';
const visibilityValues = files => Object.fromEntries(files.map(file => [file.id, file.visibility]));

function VisibilityEditor({ publication, onDirtyChange, onSavingChange, onReload }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [files, setFiles] = useState(publication.attachments);
  const [values, setValues] = useState(() => visibilityValues(publication.attachments));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const changed = files.filter(file => values[file.id] !== file.visibility);

  async function save(event) {
    event.preventDefault();
    if (saving || !changed.length) return;
    setSaving(true); onSavingChange(true); setError('');
    try {
      const { data } = await api.put(`${endpoint}/${publication.id}`, { items: changed.map(file => ({
        id: file.id, visibility: values[file.id], expectedVisibility: file.visibility
      })) });
      setFiles(data); setValues(visibilityValues(data)); onDirtyChange(false);
      showToast('Publication data visibility saved.', 'success');
    } catch (err) {
      const message = err.response?.data?.message || 'Unable to save visibility. Please try again.';
      setError(message); showToast(message, 'error');
    } finally { setSaving(false); onSavingChange(false); }
  }

  return (
    <section className="cdrd-card mt-8" aria-label="Selected publication data">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-xl font-bold text-cdrd-navy">{publication.title}</h2>
          <p className="mt-2 text-sm text-cdrd-muted">{publication.wing.name} · {publication.category.name} · {publication.type.name} · {publication.year}</p>
          <p className="mt-1 break-words text-sm text-cdrd-muted">{publication.authors.map(author => author.name).join(', ')}</p>
        </div>
        <PublicationStatus status={publication.status} />
      </div>
      <h3 className="mt-6 font-semibold text-cdrd-navy">Supporting data and attachments</h3>
      {!files.length ? <p className="mt-3 text-sm text-cdrd-muted">This publication has no supporting items.</p> : (
        <form onSubmit={save}>
          <fieldset disabled={saving} className="mt-3 space-y-3">
            <legend className="sr-only">Supporting-item visibility settings</legend>
            {files.map(file => (
              <div key={file.id} className="grid gap-4 rounded-lg bg-slate-50 p-4 sm:grid-cols-[minmax(0,1fr)_auto] xl:grid-cols-[minmax(0,1fr)_16rem_10rem] xl:items-center">
                <div className="min-w-0 sm:col-span-2 xl:col-span-1"><AttachmentInfo file={file} /></div>
                  <label className="grid min-w-0 gap-2 text-sm font-medium">
                    Visibility
                    <select aria-label={`Visibility for ${file.title || file.fileName}`} value={values[file.id]}
                      className="cdrd-control min-w-0" onChange={event => {
                        const next = { ...values, [file.id]: event.target.value };
                        setValues(next); onDirtyChange(files.some(item => next[item.id] !== item.visibility));
                      }}>
                      {attachmentVisibilityOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                    </select>
                  </label>
                <div className="self-end pb-2">
                  <AttachmentActions file={file} canDownload={user.permissions.includes('publication:download')} showDownload compact
                    contentPath={`${endpoint}/${publication.id}/attachments/${file.id}/content`} />
                </div>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button type="submit" className="cdrd-button" disabled={!changed.length}>{saving ? 'Saving…' : 'Save visibility'}</button>
              <span role="status" className="text-sm text-cdrd-muted">{changed.length ? `${changed.length} unsaved change${changed.length === 1 ? '' : 's'}` : 'All changes saved'}</span>
              <button type="button" className="text-sm font-semibold text-cdrd-navy underline" onClick={onReload}>Reload publication</button>
            </div>
          </fieldset>
          {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
        </form>
      )}
    </section>
  );
}

export default function PublicationDataVisibility() {
  const { confirmAction } = useToast();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [suggestions, setSuggestions] = useState(null);
  const [searchVersion, setSearchVersion] = useState(0);
  const [selected, setSelected] = useState(null);
  const [details, setDetails] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const query = search.trim();
  const matches = suggestions?.query === query ? suggestions : null;
  const items = matches?.data || [];
  const current = details?.selected === selected ? details : null;

  // Debounce and cancel suggestions so older responses cannot replace the current search.
  useEffect(() => {
    if (!open || query.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api.get(`${endpoint}/suggestions`, { params: { search: query }, signal: controller.signal })
        .then(({ data }) => { if (!controller.signal.aborted) setSuggestions({ query, data }); })
        .catch(err => { if (!controller.signal.aborted) setSuggestions({ query, error: err.response?.data?.message || 'Unable to search. Please try again.' }); });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, query, searchVersion]);

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    api.get(`${endpoint}/${selected.id}`, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setDetails({ selected, data }); })
      .catch(err => { if (!controller.signal.aborted) setDetails({ selected, error: err.response?.data?.message || 'Unable to load this publication.' }); });
    return () => controller.abort();
  }, [selected]);

  async function canLeave() {
    return !dirty || await confirmAction({ message: 'Discard unsaved visibility changes?', confirmLabel: 'Discard changes', danger: true });
  }
  async function selectPublication(publication) {
    if (saving || !await canLeave()) return;
    setSearch(publication.title); setOpen(false); setActive(-1); setDirty(false);
    setSelected({ id: publication.id });
  }
  async function clear() {
    if (saving || !await canLeave()) return;
    setSearch(''); setOpen(false); setActive(-1); setSelected(null); setDirty(false);
  }
  async function reload() {
    if (saving || !await canLeave()) return;
    setDirty(false); setSelected({ id: selected.id });
  }
  function submitSearch(event) {
    event.preventDefault();
    if (items.length === 1 && matches) selectPublication(items[0]);
    else { setOpen(true); setSearchVersion(version => version + 1); }
  }

  return (
    <div>
      <AdminNavigation />
      <div className="mx-auto max-w-4xl">
        <h1 className="cdrd-page-title">Publication Data Visibility</h1>
        <div className="mt-3 text-cdrd-secondary-text">
          <p>Choose who can see each supporting document, image, link or dataset location.</p>
          <p>Search for a publication, update visibility and save. The main paper stays unchanged.</p>
        </div>
        <div className="relative mt-7" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
          <form onSubmit={submitSearch} className="flex items-center gap-2 rounded-full border border-cdrd-line bg-white px-4 py-2 shadow-sm focus-within:ring-2 focus-within:ring-cdrd-blue">
            <Search size={20} aria-hidden="true" className="shrink-0 text-cdrd-muted" />
            <input role="combobox" aria-label="Search publication titles" aria-autocomplete="list" aria-controls={open && query.length >= 2 ? 'publication-suggestions' : undefined}
              aria-expanded={open && query.length >= 2} aria-activedescendant={open && active >= 0 && items[active] ? `publication-suggestion-${active}` : undefined}
              value={search} maxLength={200} disabled={saving} autoComplete="off" placeholder="Search publication titles…"
              className="min-w-0 flex-1 border-0 bg-transparent py-2 text-base outline-none"
              onFocus={() => setOpen(true)} onChange={event => { setSearch(event.target.value); setOpen(true); setActive(-1); }}
              onKeyDown={event => {
                if (event.key === 'Escape') { setOpen(false); setActive(-1); }
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  event.preventDefault(); setOpen(true);
                  setActive(index => event.key === 'ArrowDown' ? Math.min(index + 1, items.length - 1) : Math.max(index - 1, 0));
                }
                if (event.key === 'Enter' && open && items[active]) { event.preventDefault(); selectPublication(items[active]); }
              }} />
            {search && <button type="button" aria-label="Clear publication search" disabled={saving} onClick={clear} className="rounded-full p-2 text-cdrd-muted hover:bg-slate-100"><X size={18} aria-hidden="true" /></button>}
            <button type="submit" disabled={saving || query.length < 2} className="cdrd-button rounded-full text-sm">Search</button>
          </form>
          {open && query.length >= 2 && (
            <div className="absolute inset-x-0 top-full z-10 mt-2 overflow-hidden rounded-xl border border-cdrd-line bg-white shadow-lg">
              {!matches && <p role="status" className="p-4 text-sm text-cdrd-muted">Searching…</p>}
              {matches?.error && <p role="alert" className="p-4 text-sm text-red-600">{matches.error}</p>}
              {matches?.data?.length === 0 && <p role="status" className="p-4 text-sm text-cdrd-muted">No matching publications. Try another title.</p>}
              <ul id="publication-suggestions" role="listbox" aria-label="Publication suggestions" className="max-h-80 overflow-y-auto">
                {items.map((item, index) => (
                  <li key={item.id} id={`publication-suggestion-${index}`} role="option" aria-selected={index === active}>
                    <button type="button" tabIndex={-1} onMouseDown={event => event.preventDefault()} onClick={() => selectPublication(item)}
                      className={`w-full px-4 py-3 text-left hover:bg-cdrd-selected ${index === active ? 'bg-cdrd-selected' : ''}`}>
                      <span className="block break-words font-medium text-cdrd-navy">{item.title}</span>
                      <span className="mt-1 block text-xs text-cdrd-muted">{item.wing.name} · {item.year}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {selected && !current && <p role="status" className="mt-8 text-cdrd-muted">Loading publication data…</p>}
        {current?.error && <div className="cdrd-card mt-8"><p role="alert" className="text-red-600">{current.error}</p><button type="button" onClick={reload} className="mt-3 underline">Try again</button></div>}
        {current?.data && <VisibilityEditor key={selected.id} publication={current.data}
          onDirtyChange={setDirty} onSavingChange={setSaving} onReload={reload} />}
      </div>
    </div>
  );
}
