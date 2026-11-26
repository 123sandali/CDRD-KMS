import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '../../api/axios';
import { useToast } from '../../context/useToast';
import DocumentUpload from './DocumentUpload';

const schema = z.object({
  title: z.string().trim().min(3, 'Minimum 3 characters'),
  abstract: z.string().trim().min(10, 'Minimum 10 characters'),
  year: z.coerce.number().int().min(1900).max(2100),
  wingId: z.coerce.number().int().positive('Select a wing'),
  categoryId: z.coerce.number().int().positive('Select a category'),
  typeId: z.coerce.number().int().positive('Select a publication type'),
  authors: z.string().trim().min(1, 'Enter at least one author')
});

export default function PublicationForm() {
  const { id } = useParams();
  // Each draft gets its own form state, including when switching back to a new draft.
  return <PublicationEditor key={id || 'new'} id={id} />;
}

function PublicationEditor({ id }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [options, setOptions] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!!id);
  const [loadedDraftId, setLoadedDraftId] = useState(null);
  const [attachmentBusy, setAttachmentBusy] = useState(false);

  const { register, handleSubmit, reset, formState: { errors, isDirty, isSubmitting } } =
    useForm({ resolver: zodResolver(schema), defaultValues: { year: new Date().getFullYear() } });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [wings, categories, types] = await Promise.all([
          api.get('/wings', { signal: controller.signal }),
          api.get('/categories', { signal: controller.signal }),
          api.get('/publication-types', { signal: controller.signal })
        ]);
        if (controller.signal.aborted) return;

        setOptions({
          wings: wings.data,
          categories: categories.data,
          types: types.data
        });

        if (id) {
          const { data } = await api.get(`/publications/${id}`, { signal: controller.signal });
          if (controller.signal.aborted) return;
          if (!['DRAFT', 'CHANGES_REQUESTED'].includes(data.status))
            throw new Error('This publication cannot be edited');

          reset({
            ...data,
            authors: data.authors.map(a => a.name).join(', ')
          });
          setLoadedDraftId(id);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const message = err.response?.data?.message || err.message;
        setError(message);
        showToast(message, 'error');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [id, reset, showToast]);

  const save = async values => {
    setError('');

    const data = {
      ...values,
      authors: values.authors.split(',').map(name => name.trim()).filter(Boolean)
    };

    try {
      if (id) {
        await api.patch(`/publications/${id}`, data);
        navigate('/my-publications', {
          replace: true,
          state: { message: 'Publication updated successfully.' }
        });
      } else {
        // Save first so uploads have a publication ID to attach to.
        const { data: draft } = await api.post('/publications', data);
        showToast('Draft created. You can now upload files and submit for review.', 'success');
        navigate(`/publications/${draft.id}/edit`, { replace: true });
      }
    } catch (err) {
      const message = err.response?.data?.message || 'Unable to save publication';
      setError(message);
      showToast(message, 'error');
    }
  };

  if (loading) return <p>Loading publication...</p>;
  if (id && loadedDraftId !== id) return (
    <div>
      {error && <p role="alert">{error}</p>}
      <Link to="/my-publications">Back to My Publications</Link>
    </div>
  );

  const inputClass = 'w-full rounded-lg border border-slate-300 bg-white p-3';

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="mb-2 text-3xl font-bold text-cdrd-navy">
        {id ? 'Edit Publication' : 'Create Publication'}
      </h1>
      <p className="mb-8 text-cdrd-muted">Enter the details of your completed research publication.</p>
      {!id && <p className="mb-4 text-cdrd-muted">Save the draft first to upload documents and submit it for review.</p>}

      <form onSubmit={handleSubmit(save)} className="space-y-5 rounded-xl bg-white p-8 shadow-sm">

        {[
          ['title', 'Publication Title'],
          ['year', 'Publication Year'],
          ['authors', 'Authors (separate names with commas)']
        ].map(([name, label]) => (
          <div key={name}>
            <label htmlFor={name} className="mb-2 block font-medium">{label}</label>
            <input id={name} {...register(name)} className={inputClass}
              aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : undefined} />
            <p id={`${name}-error`} className="text-sm text-red-600">{errors[name]?.message}</p>
          </div>
        ))}

        {[
          ['wingId', 'Wing', options.wings],
          ['categoryId', 'Category', options.categories],
          ['typeId', 'Publication Type', options.types]
        ].map(([name, label, items]) => (
          <div key={name}>
            <label htmlFor={name} className="mb-2 block font-medium">{label}</label>
            <select id={name} {...register(name)} className={inputClass}
              aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : undefined}>
              <option value="">Select {label}</option>
              {items?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <p id={`${name}-error`} className="text-sm text-red-600">{errors[name]?.message}</p>
          </div>
        ))}

        <div>
          <label htmlFor="abstract" className="mb-2 block font-medium">Abstract / Summary</label>
          <textarea id="abstract" {...register('abstract')} rows={5} className={inputClass}
            aria-invalid={!!errors.abstract} aria-describedby={errors.abstract ? 'abstract-error' : undefined} />
          <p id="abstract-error" className="text-sm text-red-600">{errors.abstract?.message}</p>
        </div>

        {error && <p role="alert" className="text-red-600">{error}</p>}

        <div className="flex flex-wrap items-center gap-4">
          <button disabled={isSubmitting || attachmentBusy}
            className="rounded-lg bg-cdrd-orange px-6 py-3 font-semibold text-white disabled:opacity-50">
            {isSubmitting ? 'Saving...' : 'Save Draft'}
          </button>
          <Link to="/my-publications" className="font-semibold text-cdrd-navy">
            Back to My Publications
          </Link>
        </div>
      </form>
      {id && <DocumentUpload key={id} publicationId={id} saving={isSubmitting} hasUnsavedChanges={isDirty} onBusyChange={setAttachmentBusy} />}
    </div>
  );
}
