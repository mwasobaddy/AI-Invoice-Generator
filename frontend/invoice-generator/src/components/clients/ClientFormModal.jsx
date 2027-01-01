import { useEffect, useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import axiosInstance from '../../utils/axiosinstance';
import { API_PATHS } from '../../utils/apiPaths';
import { useAsyncAction } from '../../hooks/useAsyncAction';

const emptyForm = { name: '', email: '', address: '', phone: '', notes: '' };

const ClientFormModal = ({ open, client, onClose, onSaved }) => {
    const [form, setForm] = useState(emptyForm);
    const { loading, run } = useAsyncAction();

    useEffect(() => {
        if (open) {
            setForm(client
                ? {
                    name: client.name || '',
                    email: client.email || '',
                    address: client.address || '',
                    phone: client.phone || '',
                    notes: client.notes || '',
                }
                : emptyForm);
        }
    }, [open, client]);

    if (!open) return null;

    const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!form.name.trim() || loading) return;
        run(async (signal) => {
            try {
                const config = { signal, skipAuthRedirect: true };
                if (client?._id) {
                    await axiosInstance.put(API_PATHS.CLIENTS.UPDATE(client._id), form, config);
                    toast.success('Client updated');
                } else {
                    await axiosInstance.post(API_PATHS.CLIENTS.CREATE, form, config);
                    toast.success('Client added');
                }
                onSaved?.();
                onClose?.();
            } catch (err) {
                toast.error(err.response?.data?.message || 'Could not save client');
            }
        });
    };

    const inputClass = 'h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-blue-900 placeholder:text-slate-400 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15';

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
            <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
                <div className="mb-5 flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-bold text-blue-900">{client ? 'Edit client' : 'Add client'}</h2>
                        <p className="mt-1 text-xs text-slate-500">Save details to reuse when creating invoices.</p>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Close">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label htmlFor="client-name" className="mb-1.5 block text-sm font-semibold text-blue-900">Client name *</label>
                        <input id="client-name" name="name" value={form.name} onChange={set('name')} placeholder="Acme Studio" required className={inputClass} />
                    </div>
                    <div>
                        <label htmlFor="client-email" className="mb-1.5 block text-sm font-semibold text-blue-900">Email</label>
                        <input id="client-email" name="email" type="email" value={form.email} onChange={set('email')} placeholder="billing@acme.com" className={inputClass} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="client-address" className="mb-1.5 block text-sm font-semibold text-blue-900">Address</label>
                            <input id="client-address" name="address" value={form.address} onChange={set('address')} placeholder="1 Client Ave" className={inputClass} />
                        </div>
                        <div>
                            <label htmlFor="client-phone" className="mb-1.5 block text-sm font-semibold text-blue-900">Phone</label>
                            <input id="client-phone" name="phone" value={form.phone} onChange={set('phone')} placeholder="+1 555 0100" className={inputClass} />
                        </div>
                    </div>
                    <div>
                        <label htmlFor="client-notes" className="mb-1.5 block text-sm font-semibold text-blue-900">Notes</label>
                        <textarea id="client-notes" name="notes" rows={2} value={form.notes} onChange={set('notes')} placeholder="Payment preferences, PO numbers…" className={`${inputClass} h-auto py-2.5`} />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                        <button type="button" onClick={onClose} className="h-11 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
                        <button type="submit" disabled={loading || !form.name.trim()} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-bold text-blue-950 hover:bg-[#e8851c] disabled:opacity-60">
                            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                            {client ? 'Save changes' : 'Add client'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ClientFormModal;
