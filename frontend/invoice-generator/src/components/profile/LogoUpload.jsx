import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ImagePlus, Trash2, Loader2, Lock } from 'lucide-react';
import { toast } from 'react-hot-toast';
import axiosInstance from '../../utils/axiosinstance';
import { API_PATHS } from '../../utils/apiPaths';
import { useAsyncAction } from '../../hooks/useAsyncAction';

const LogoUpload = ({ user, onUpdated }) => {
  const inputRef = useRef(null);
  const { loading, run } = useAsyncAction();
  const isPaid = user?.plan === 'pro' || user?.plan === 'business';
  const logo = user?.logo || null;

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || loading) return;
    if (file.size > 1024 * 1024) {
      toast.error('Logo must be under 1 MB.');
      return;
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast.error('Upload a PNG, JPEG, or WebP image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => run(async (signal) => {
      try {
        const { data } = await axiosInstance.post(
          API_PATHS.AUTH.LOGO,
          { dataUrl: reader.result },
          { signal, skipAuthRedirect: true }
        );
        onUpdated?.(data.logo);
        toast.success('Logo uploaded — it will appear on new invoices.');
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to upload logo');
      }
    });
    reader.onerror = () => toast.error('Could not read the selected file.');
    reader.readAsDataURL(file);
  };

  const handleRemove = () => run(async (signal) => {
    try {
      await axiosInstance.delete(API_PATHS.AUTH.LOGO, { signal, skipAuthRedirect: true });
      onUpdated?.(null);
      toast.success('Logo removed');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove logo');
    }
  });

  return (
    <div className="mb-8 rounded-xl border border-slate-200 bg-slate-50/60 p-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={logo || '/logo.webp'}
            alt="Business logo preview"
            className="h-14 w-14 rounded-lg border border-slate-200 bg-white object-contain p-1.5"
          />
          <div>
            <h2 className="text-sm font-bold text-blue-900">Business logo</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isPaid
                ? 'Appears on your PDF invoices and shared invoices (PNG, JPG or WebP, max 1 MB).'
                : 'Available on Pro and Business plans. Free invoices display the AI Invoice App watermark.'}
            </p>
          </div>
        </div>

        {isPaid ? (
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFile}
              className="hidden"
              aria-label="Upload business logo"
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={loading}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-bold text-blue-950 hover:bg-[#e8851c] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
              {loading ? 'Uploading…' : logo ? 'Replace logo' : 'Upload logo'}
            </button>
            {logo && (
              <button
                type="button"
                onClick={handleRemove}
                disabled={loading}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
              >
                <Trash2 className="h-4 w-4" /> Remove
              </button>
            )}
          </div>
        ) : (
          <Link
            to="/pricing"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-blue-900 hover:bg-slate-50"
          >
            <Lock className="h-4 w-4" /> Upgrade to Pro
          </Link>
        )}
      </div>
    </div>
  );
};

export default LogoUpload;
