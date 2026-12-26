import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

// Bundle the PDF.js worker locally with Vite so rendering works without external CDNs
// or blocked blob-URL iframe navigation inside sandboxed environments.
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2;
const ZOOM_STEP = 0.25;

interface PdfPreviewProps {
  url: string;
  fileName: string;
}

function describePdfError(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name?: unknown }).name ?? '');
    if (name === 'PasswordException') {
      return 'This PDF is password-protected and cannot be previewed inline.';
    }
    if (name === 'InvalidPDFException' || name === 'FormatError') {
      return 'This PDF appears invalid or corrupted and could not be rendered.';
    }
    if (name === 'MissingPDFException') {
      return 'The selected PDF data is unavailable in memory.';
    }
  }
  return 'Could not render this PDF inline. You can open or download the original file below.';
}

export function PdfPreview({ url, fileName }: PdfPreviewProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(0);
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [renderingPage, setRenderingPage] = useState(false);
  const [error, setError] = useState<string>('');

  // Track preview stage width so 100% zoom cleanly fits the Document Preview column.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.max(0, Math.floor(el.clientWidth) - 24);
      setContainerWidth(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Load PDF bytes in the main thread and parse via PDF.js without passing a blob URL to the worker.
  useEffect(() => {
    let active = true;
    const abortController = new AbortController();
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
    let loadedDoc: pdfjsLib.PDFDocumentProxy | null = null;

    setLoadingDoc(true);
    setError('');
    setPdfDoc(null);
    setPageCount(0);
    setPageNumber(1);
    setZoom(1);

    (async () => {
      try {
        const response = await fetch(url, { signal: abortController.signal });
        if (!response.ok) {
          throw new Error('Could not read the selected PDF file from browser memory.');
        }
        const buffer = await response.arrayBuffer();
        if (!active) return;
        if (buffer.byteLength === 0) {
          throw new Error('The selected PDF file is empty.');
        }

        const data = new Uint8Array(buffer);
        loadingTask = pdfjsLib.getDocument({ data });
        const doc = await loadingTask.promise;
        if (!active) {
          void doc.cleanup().catch(() => {});
          void loadingTask.destroy().catch(() => {});
          return;
        }
        loadedDoc = doc;
        setPdfDoc(doc);
        setPageCount(doc.numPages);
        setPageNumber(1);
      } catch (err) {
        if (!active || abortController.signal.aborted) return;
        setError(describePdfError(err));
      } finally {
        if (active) setLoadingDoc(false);
      }
    })();

    return () => {
      active = false;
      abortController.abort();
      if (loadedDoc) {
        void loadedDoc.cleanup().catch(() => {});
      }
      if (loadingTask) {
        void loadingTask.destroy().catch(() => {});
      }
    };
  }, [url]);

  // Render the active page onto <canvas> whenever page, zoom, or container width changes.
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;
    setRenderingPage(true);

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;

        const unscaled = page.getViewport({ scale: 1 });
        const fitWidth = containerWidth > 120 ? containerWidth : 520;
        const baseScale = fitWidth / unscaled.width;
        const cssScale = Math.max(0.2, baseScale * zoom);
        const cssViewport = page.getViewport({ scale: cssScale });

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const canvas = canvasRef.current;
        canvas.width = Math.max(1, Math.floor(cssViewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(cssViewport.height * dpr));
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;

        renderTask = page.render({
          canvas,
          viewport: cssViewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        await renderTask.promise;
        if (!cancelled) setError('');
      } catch (err) {
        if (cancelled) return;
        if (
          err &&
          typeof err === 'object' &&
          'name' in err &&
          (err as { name?: unknown }).name === 'RenderingCancelledException'
        ) {
          return;
        }
        setError(describePdfError(err));
      } finally {
        if (!cancelled) setRenderingPage(false);
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask) renderTask.cancel();
    };
  }, [pdfDoc, pageNumber, zoom, containerWidth]);

  const canPrev = pageNumber > 1;
  const canNext = pageCount > 0 && pageNumber < pageCount;

  return (
    <div className="pb-pdf-viewer" aria-label={`PDF preview: ${fileName}`}>
      <div className="pb-pdf-toolbar">
        <div className="pb-pdf-group" aria-label="PDF page navigation">
          <button
            type="button"
            className="pb-pdf-btn"
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            disabled={!canPrev || loadingDoc || !!error}
            aria-label="Previous PDF page"
            title="Previous page"
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <span className="pb-pdf-page-ind" aria-live="polite">
            {pageCount > 0 ? `Page ${pageNumber} of ${pageCount}` : 'Loading…'}
          </span>
          <button
            type="button"
            className="pb-pdf-btn"
            onClick={() => setPageNumber((p) => Math.min(pageCount, p + 1))}
            disabled={!canNext || loadingDoc || !!error}
            aria-label="Next PDF page"
            title="Next page"
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>

        <div className="pb-pdf-group" aria-label="PDF zoom controls">
          <button
            type="button"
            className="pb-pdf-btn"
            onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))))}
            disabled={zoom <= MIN_ZOOM || loadingDoc || !!error}
            aria-label="Zoom out PDF"
            title="Zoom out"
          >
            <ZoomOut aria-hidden="true" />
          </button>
          <span className="pb-pdf-zoom-ind">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="pb-pdf-btn"
            onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))))}
            disabled={zoom >= MAX_ZOOM || loadingDoc || !!error}
            aria-label="Zoom in PDF"
            title="Zoom in"
          >
            <ZoomIn aria-hidden="true" />
          </button>
          <button
            type="button"
            className="pb-pdf-btn"
            onClick={() => setZoom(1)}
            disabled={zoom === 1 || loadingDoc || !!error}
            aria-label="Reset PDF zoom"
            title="Reset zoom (100%)"
          >
            <RotateCcw aria-hidden="true" />
          </button>
        </div>

        <div className="pb-pdf-group pb-pdf-links">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="pb-pdf-link"
            title="Open original PDF in a new tab"
          >
            <ExternalLink aria-hidden="true" />
            <span>Open PDF</span>
          </a>
          <a
            href={url}
            download={fileName}
            className="pb-pdf-link"
            title={`Download ${fileName}`}
          >
            <Download aria-hidden="true" />
            <span>Download</span>
          </a>
        </div>
      </div>

      <div ref={stageRef} className="pb-pdf-stage">
        {loadingDoc && (
          <div className="pb-pdf-status" role="status">
            Rendering PDF preview…
          </div>
        )}

        {error && !loadingDoc && (
          <div className="pb-pdf-error" role="alert">
            <AlertTriangle aria-hidden="true" />
            <div className="pb-pdf-error-body">
              <strong>PDF preview unavailable</strong>
              <span>{error}</span>
              <div className="pb-pdf-fallback-actions">
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pb-btn-outline is-focus"
                >
                  <ExternalLink aria-hidden="true" />
                  <span>Open PDF</span>
                </a>
                <a href={url} download={fileName} className="pb-btn-outline">
                  <Download aria-hidden="true" />
                  <span>Download</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {!error && pdfDoc && (
          <div className={`pb-pdf-canvas-wrap ${renderingPage ? 'is-rendering' : ''}`}>
            <canvas
              ref={canvasRef}
              className="pb-pdf-canvas"
              aria-label={`${fileName}, page ${pageNumber} of ${pageCount}`}
            />
          </div>
        )}
      </div>
    </div>
  );
}
