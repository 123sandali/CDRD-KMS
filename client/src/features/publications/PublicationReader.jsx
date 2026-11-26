import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import api from '../../api/axios';
import { useToast } from '../../context/ToastContext';

export default function PublicationReader({ assessment = false }) {
  const { id, fileId } = useParams();
  const { state } = useLocation();

  const back = assessment ? `/assessments/${id}` : `/library/${id}`;
  return <PdfReader key={fileId} back={back} fileId={fileId} fileName={state?.fileName} />;
}

function PdfReader({ back, fileId, fileName }) {
  const { showToast } = useToast();
  const [pages, setPages] = useState([]);
  const [error, setError] = useState('');
  const [finished, setFinished] = useState(false);
  const [retry, setRetry] = useState(0);
  const sentinel = useRef(null);
  const nextPage = useRef(1);
  const imageUrls = useRef([]);

  useEffect(() => {
    const urls = imageUrls.current;
    return () => {
      urls.forEach(url => URL.revokeObjectURL(url));
      urls.length = 0;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const target = sentinel.current;
    if (!target) return;

    let loading = false;
    let frame;

    async function loadPage() {
      if (loading || controller.signal.aborted) return;

      loading = true;
      observer.unobserve(target);

      try {
        const page = nextPage.current;
        const { data } = await api.get(`/attachments/${fileId}/preview`, {
          params: { page },
          responseType: 'blob',
          signal: controller.signal
        });

        if (controller.signal.aborted) return;

        const imageUrl = URL.createObjectURL(data);
        imageUrls.current.push(imageUrl);
        nextPage.current++;
        setPages(current => [...current, { number: page, imageUrl }]);
        frame = requestAnimationFrame(() => {
          if (!controller.signal.aborted) observer.observe(target);
        });
      } catch (err) {
        if (controller.signal.aborted) return;

        let message = 'Unable to load the PDF preview.';
        if (err.response?.data instanceof Blob) {
          try {
            const body = JSON.parse(await err.response.data.text());
            if (typeof body.message === 'string') message = body.message;
          } catch {
            // Some responses have no JSON error message.
          }
        }
        if (controller.signal.aborted) return;

        if (err.response?.status === 404 && message === 'This PDF has no such page.' && nextPage.current > 1) {
          setFinished(true);
        } else {
          const finalMessage = err.response?.status === 401
            ? 'Your session expired. Sign in again to preview this file.'
            : message;
          setError(finalMessage);
          showToast(finalMessage, 'error');
        }
      } finally {
        loading = false;
      }
    }

    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) void loadPage();
    }, { rootMargin: '1200px 0px' });

    if (nextPage.current === 1) void loadPage();
    else observer.observe(target);

    return () => {
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [fileId, retry, showToast]);

  return (
    <main className="min-h-dvh bg-cdrd-background">
      <header className="sticky top-0 z-10 border-b border-cdrd-line bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <Link to={back} className="cdrd-button cdrd-button--secondary text-sm">
              ← Back to publication
            </Link>
            <h1 className="mt-2 break-words text-lg font-bold text-cdrd-navy">{fileName || 'PDF preview'}</h1>
          </div>
          {finished && <p className="cdrd-status">{pages.length} {pages.length === 1 ? 'page' : 'pages'}</p>}
        </div>
      </header>

      <section aria-label="Document pages" className="mx-auto max-w-5xl space-y-5 px-3 py-5 sm:px-6">
        {pages.map(({ number, imageUrl }) => (
          <figure key={number} className="overflow-hidden rounded-xl border border-cdrd-line bg-white shadow-sm">
            <img src={imageUrl} alt={`PDF page ${number}`} className="block w-full" />
            <figcaption className="border-t border-cdrd-line px-3 py-2 text-center text-sm text-cdrd-secondary-text">
              Page {number}
            </figcaption>
          </figure>
        ))}
        <div ref={sentinel} className="py-3 text-center">
          {!finished && !error && <p role="status">{pages.length ? 'Loading more pages…' : 'Loading preview…'}</p>}
          {error && (
            <>
              <p role="alert" className="text-red-600">{error}</p>
              <button type="button" className="cdrd-button cdrd-button--secondary mt-2 text-sm"
                onClick={() => { setError(''); setRetry(value => value + 1); }}>
                Try again
              </button>
            </>
          )}
        </div>
      </section>
    </main>
  );
}