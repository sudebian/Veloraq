import { useEffect, useState } from 'react';
import { FileImage, Download, Fingerprint, QrCode, Files } from 'lucide-react';
import { download } from './platform';
import type { MessageKey } from './i18n';
type Props = {
  files: File[];
  input: string;
  t: (key: MessageKey) => string;
  onOutput: (s: string) => void;
  notify: (s: string) => void;
};
export default function FileTools({ files, input, t, onOutput, notify }: Props) {
  const [preview, setPreview] = useState(''),
    [width, setWidth] = useState(800),
    [height, setHeight] = useState(600),
    [quality, setQuality] = useState(85),
    [format, setFormat] = useState('image/webp'),
    [prefix, setPrefix] = useState('veloraq'),
    [qr, setQr] = useState('');
  const file = files[0];
  useEffect(() => {
    if (!file?.type.startsWith('image/') || file.type === 'image/svg+xml') {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    let active = true;
    setPreview('');
    const img = new Image();
    img.onload = () => {
      if (!active) return;
      if (img.naturalWidth * img.naturalHeight > 40_000_000) {
        notify('Image exceeds 40 megapixels');
        return;
      }
      setWidth(img.naturalWidth);
      setHeight(img.naturalHeight);
      setPreview(url);
    };
    img.onerror = () => {
      if (active) notify('Unsupported or damaged image');
    };
    img.src = url;
    return () => {
      active = false;
      img.onload = null;
      img.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file, notify]);
  async function safe(fn: () => Promise<void>) {
    try {
      await fn();
    } catch (e) {
      notify(e instanceof Error ? e.message : t('error'));
    }
  }
  async function canvasImage() {
    if (!preview) throw new Error(t('selectImage'));
    const img = new Image();
    img.src = preview;
    await img.decode();
    if (img.naturalWidth * img.naturalHeight > 40_000_000)
      throw new Error('Image exceeds 40 megapixels');
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext('2d')!.drawImage(img, 0, 0);
    return canvas;
  }
  return (
    <div className="file-tools">
      <div className="section-title">
        <FileImage size={18} />
        <h2>{t('inspector')}</h2>
      </div>
      <p className="muted">
        {t('fileSub')} {t('fileLimit')}
      </p>
      {file && (
        <div className="file-card">
          <Files size={28} />
          <div>
            <strong>{file.name}</strong>
            <small>
              {file.size.toLocaleString()} B · {file.type || 'application/octet-stream'} ·{' '}
              {new Date(file.lastModified).toLocaleDateString()}
            </small>
          </div>
          <button
            onClick={() =>
              safe(async () => {
                const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
                onOutput(
                  [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join(''),
                );
              })
            }
          >
            <Fingerprint size={16} />
            {t('checksum')}
          </button>
        </div>
      )}
      <div className="tool-grid">
        <section className="panel padded">
          <h3>{t('image')}</h3>
          {preview ? (
            <img className="image-preview" alt={file.name} src={preview} />
          ) : (
            <p className="empty-small">{t('selectImage')}</p>
          )}
          <div className="form-row">
            <label>
              {t('imageWidth')}
              <input
                type="number"
                min="1"
                max="8192"
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
              />
            </label>
            <label>
              {t('imageHeight')}
              <input
                type="number"
                min="1"
                max="8192"
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
              />
            </label>
          </div>
          <div className="form-row">
            <label>
              {t('format')}
              <select value={format} onChange={(e) => setFormat(e.target.value)}>
                <option>image/webp</option>
                <option>image/png</option>
                <option>image/jpeg</option>
              </select>
            </label>
            <label>
              {t('quality')}
              <input
                type="number"
                min="1"
                max="100"
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
              />
            </label>
          </div>
          <p className="muted small">{t('metadataNote')}</p>
          <button
            disabled={!preview}
            onClick={() =>
              safe(async () => {
                if (
                  !Number.isInteger(width) ||
                  !Number.isInteger(height) ||
                  width < 1 ||
                  height < 1 ||
                  width > 8192 ||
                  height > 8192 ||
                  width * height > 40_000_000 ||
                  quality < 1 ||
                  quality > 100
                )
                  throw new Error('Invalid image dimensions or quality');
                if (!confirm(t('confirmMetadata'))) return;
                const source = await canvasImage(),
                  target = document.createElement('canvas');
                target.width = width;
                target.height = height;
                target.getContext('2d')!.drawImage(source, 0, 0, width, height);
                const blob = await new Promise<Blob | null>((resolve) =>
                  target.toBlob(resolve, format, quality / 100),
                );
                if (!blob) throw new Error('Image export failed');
                download(blob, `veloraq-image.${blob.type.split('/')[1]}`);
              })
            }
          >
            <Download size={16} />
            {t('convertImage')}
          </button>
        </section>
        <section className="panel padded">
          <h3>
            <QrCode size={18} /> QR
          </h3>
          <p className="muted small">{t('input')} → QR</p>
          <button
            disabled={!input || input.length > 2000}
            onClick={() =>
              safe(async () => {
                const QRCode = await import('qrcode');
                setQr(await QRCode.toDataURL(input, { width: 320, margin: 2 }));
              })
            }
          >
            {t('qrCreate')}
          </button>
          {qr && (
            <>
              <img className="qr-preview" src={qr} alt="QR" />
              <button
                onClick={() =>
                  safe(async () =>
                    download(
                      new Blob([Uint8Array.from(atob(qr.split(',')[1]), (c) => c.charCodeAt(0))], {
                        type: 'image/png',
                      }),
                      'veloraq-qr.png',
                    ),
                  )
                }
              >
                {t('save')}
              </button>
            </>
          )}
          <button
            disabled={!preview}
            onClick={() =>
              safe(async () => {
                const canvas = await canvasImage();
                const data = canvas
                  .getContext('2d')!
                  .getImageData(0, 0, canvas.width, canvas.height);
                const jsQR = (await import('jsqr')).default;
                const code = jsQR(data.data, data.width, data.height);
                if (!code) throw new Error(t('noQr'));
                onOutput(code.data);
              })
            }
          >
            {t('qrRead')}
          </button>
        </section>
      </div>
      {files.length > 1 && (
        <section className="panel padded">
          <h3>{t('batch')}</h3>
          <p className="muted">{t('batchNote')}</p>
          <label>
            {t('batchName')}
            <input
              value={prefix}
              maxLength={60}
              onChange={(e) => setPrefix(e.target.value.replace(/[^\p{L}\p{N}_-]/gu, ''))}
            />
          </label>
          <ul className="rename-list">
            {files.map((f, i) => (
              <li key={i}>
                {f.name}
                <span>→</span>
                {prefix || 'file'}-{String(i + 1).padStart(3, '0')}
                {/\.[a-z0-9]{1,10}$/i.exec(f.name)?.[0] ?? ''}
              </li>
            ))}
          </ul>
          <button
            onClick={() =>
              files.forEach((f, i) =>
                download(
                  f,
                  `${prefix || 'file'}-${String(i + 1).padStart(3, '0')}${/\.[a-z0-9]{1,10}$/i.exec(f.name)?.[0] ?? ''}`,
                ),
              )
            }
          >
            {t('batchExport')}
          </button>
        </section>
      )}
    </div>
  );
}
