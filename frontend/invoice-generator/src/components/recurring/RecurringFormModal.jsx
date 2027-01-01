import { useEffect, useState } from 'react';
import { X, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import axiosInstance from '../../utils/axiosinstance';
import { API_PATHS } from '../../utils/apiPaths';
import { useAsyncAction } from '../../hooks/useAsyncAction';

const emptyItem = { name: '', quantity: 1, unitPrice: '', taxPercent: 0 };
const emptyForm = {
    clientId: '',
    billingTo: { clientName: '', email: '', address: '', phone: '' },
    frequency: 'monthly',
    startDate: '',
    autoEmail: true,
    paymentTerms: 'Net 15',
    notes: '',
    items: [{ ...emptyItem }],
};

const RecurringFormModal = ({ open, schedule, savedClients = [], onClose, onSaved }) => {
    const [form, setForm] = useState(emptyForm);
    const { loading, run } = useAsyncAction();

    useEffect(() => {
        if (!open) return;
        if (schedule) {
            setForm({
                clientId: schedule.clientId?._id || schedule.clientId || '',
                billingTo: {
                    clientName: schedule.billingTo?.clientName || '',
                    email: schedule.billingTo?.email || '',
                    address: schedule.billingTo?.address || '',
                    phone: schedule.billingTo?.phone || '',
                },
                frequency: schedule.frequency || 'monthly',
                startDate: schedule.nextRunAt ? schedule.nextRunAt.slice(0, 10) : '',
                autoEmail: schedule.autoEmail !== false,
                paymentTerms: schedule.paymentTerms || 'Net 15',
                notes: schedule.notes || '',
                items: (schedule.items || []).map((i) => ({
                    name: i.name || '', quantity: i.quantity ?? 1, unitPrice: i.unitPrice ?? '', taxPercent: i.taxPercent ?? 0,
                })),
            });
        } else {
            setForm(emptyForm);
        }
    }, [open, schedule]);

    if (!open) return null;

    const input = 'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-blue-900 placeholder:text-slate-400 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15';
    const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));
    const setClientField = (field, value) => setForm((prev) => ({ ...prev, billingTo: { ...prev.billingTo, [field]: value } }));
    const setItem = (index, field, value) => setForm((prev) => ({
        ...prev,
        items: prev.items.map((it, i) => (i === index ? { ...it, [field]: value } : it)),
    }));

    const handlePickClient = (e) => {
        const client = savedClients.find((c) => c._id === e.target.value);
        setField('clientId', e.target.value);
        if (client) {
            setForm((prev) => ({
                ...prev,
                clientId: client._id,
                billingTo: {
                    clientName: client.name || '',
                    email: client.email || '',
                    address: client.address || '',
                    phone: client.phone || '',
                },
            }));
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!form.billingTo.clientName.trim() || !form.items.length || loading) return;
        run(async (signal) => {
            try {
                const config = { signal, skipAuthRedirect: true };
                const payload = {
                    ...form,
                    clientId: form.clientId || null,
                    startDate: form.startDate || undefined,
                    items: form.items.map((i) => ({
                        name: i.name.trim(),
                        quantity: Number(i.quantity) || 1,
                        unitPrice: Number(i.unitPrice) || 0,
                        taxPercent: Number(i.taxPercent) || 0,
                    })),
                };
                if (schedule?._id) {
                    await axiosInstance.put(API_PATHS.RECURRING.UPDATE(schedule._id), payload, config);
                    toast.success('Schedule updated');
                } else {
                    await axiosInstance.post(API_PATHS.RECURRING.CREATE, payload, config);
                    toast.success('Recurring schedule created');
                }
                onSaved?.();
                onClose?.();
            } catch (err) {
                toast.error(err.response?.data?.message || 'Could not save schedule');
            }
        });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
            <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
                <div className="mb-5 flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-bold text-blue-900">{schedule ? 'Edit schedule' : 'New recurring invoice'}</h2>
                        <p className="mt-1 text-xs text-slate-500">Automatically create and email invoices on a schedule.</p>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Close">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label htmlFor="rec-frequency" className="mb-1.5 block text-xs font-semibold text-blue-900">Frequency *</label>
                            <select id="rec-frequency" value={form.frequency} onChange={(e) => setField('frequency', e.target.value)} className={input}>
                                <option value="weekly">Weekly</option>
                                <option value="monthly">Monthly</option>
                                <option value="quarterly">Quarterly</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="rec-start" className="mb-1.5 block text-xs font-semibold text-blue-900">First / next run</label>
                            <input id="rec-start" type="date" value={form.startDate} onChange={(e) => setField('startDate', e.target.value)} className={input} />
                        </div>
                        <div>
                            <label htmlFor="rec-terms" className="mb-1.5 block text-xs font-semibold text-blue-900">Payment terms</label>
                            <select id="rec-terms" value={form.paymentTerms} onChange={(e) => setField('paymentTerms', e.target.value)} className={input}>
                                {['Net 15', 'Net 30', 'Net 45', 'Due on Receipt'].map((t) => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                    </div>

                    {savedClients.length > 0 && !schedule && (
                        <div>
                            <label htmlFor="rec-client" className="mb-1.5 block text-xs font-semibold text-blue-900">Fill from saved client</label>
                            <select id="rec-client" value={form.clientId} onChange={handlePickClient} className={input}>
                                <option value="">Choose a client…</option>
                                {savedClients.map((c) => <option key={c._id} value={c._id}>{c.name}{c.email ? ` — ${c.email}` : ''}</option>)}
                            </select>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="rec-client-name" className="mb-1.5 block text-xs font-semibold text-blue-900">Client name *</label>
                            <input id="rec-client-name" value={form.billingTo.clientName} onChange={(e) => setClientField('clientName', e.target.value)} placeholder="Acme Studio" required className={input} />
                        </div>
                        <div>
                            <label htmlFor="rec-client-email" className="mb-1.5 block text-xs font-semibold text-blue-900">Client email</label>
                            <input id="rec-client-email" type="email" value={form.billingTo.email} onChange={(e) => setClientField('email', e.target.value)} placeholder="billing@acme.com" className={input} />
                        </div>
                        <div>
                            <label htmlFor="rec-client-address" className="mb-1.5 block text-xs font-semibold text-blue-900">Address</label>
                            <input id="rec-client-address" value={form.billingTo.address} onChange={(e) => setClientField('address', e.target.value)} className={input} />
                        </div>
                        <div>
                            <label htmlFor="rec-client-phone" className="mb-1.5 block text-xs font-semibold text-blue-900">Phone</label>
                            <input id="rec-client-phone" value={form.billingTo.phone} onChange={(e) => setClientField('phone', e.target.value)} className={input} />
                        </div>
                    </div>

                    <div>
                        <div className="mb-2 flex items-center justify-between">
                            <span className="text-xs font-semibold text-blue-900">Line items *</span>
                            <button type="button" onClick={() => setForm((p) => ({ ...p, items: [...p.items, { ...emptyItem }] }))} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-900 hover:underline">
                                <Plus className="h-3.5 w-3.5" /> Add item
                            </button>
                        </div>
                        <div className="space-y-2">
                            {form.items.map((item, idx) => (
                                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                                    <input aria-label={`Item ${idx + 1} name`} value={item.name} onChange={(e) => setItem(idx, 'name', e.target.value)} placeholder="Service" required className={`${input} col-span-5`} />
                                    <input aria-label={`Item ${idx + 1} quantity`} type="number" min="1" step="1" value={item.quantity} onChange={(e) => setItem(idx, 'quantity', e.target.value)} className={`${input} col-span-2`} />
                                    <input aria-label={`Item ${idx + 1} price`} type="number" min="0" step="0.01" value={item.unitPrice} onChange={(e) => setItem(idx, 'unitPrice', e.target.value)} placeholder="Price" className={`${input} col-span-2`} />
                                    <input aria-label={`Item ${idx + 1} tax percent`} type="number" min="0" max="100" step="0.1" value={item.taxPercent} onChange={(e) => setItem(idx, 'taxPercent', e.target.value)} placeholder="Tax %" className={`${input} col-span-2`} />
                                    <button type="button" onClick={() => setForm((p) => ({ ...p, items: p.items.filter((_, i) => i !== idx) }))} disabled={form.items.length === 1} className="col-span-1 rounded-lg p-2 text-red-500 hover:bg-red-50 disabled:opacity-40" aria-label="Remove item">
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label htmlFor="rec-notes" className="mb-1.5 block text-xs font-semibold text-blue-900">Notes</label>
                        <textarea id="rec-notes" rows={2} value={form.notes} onChange={(e) => setField('notes', e.target.value)} className={`${input} h-auto py-2`} />
                    </div>

                    <label className="flex items-center gap-2 text-sm text-blue-900">
                        <input type="checkbox" checked={form.autoEmail} onChange={(e) => setField('autoEmail', e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-blue-900" />
                        Automatically email each generated invoice to the client
                    </label>

                    <div className="flex items-center justify-end gap-3 pt-2">
                        <button type="button" onClick={onClose} className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
                        <button type="submit" disabled={loading || !form.billingTo.clientName.trim()} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-bold text-blue-950 hover:bg-[#e8851c] disabled:opacity-60">
                            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                            {schedule ? 'Save schedule' : 'Create schedule'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default RecurringFormModal;
