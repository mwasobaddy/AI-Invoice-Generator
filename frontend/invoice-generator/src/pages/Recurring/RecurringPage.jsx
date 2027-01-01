import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, RefreshCw, Pause, Play, Edit, Trash2, Loader2, CalendarClock, ArrowUpRight } from 'lucide-react';
import { toast } from 'react-hot-toast';
import moment from 'moment';
import axiosInstance from '../../utils/axiosinstance';
import { API_PATHS } from '../../utils/apiPaths';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import RecurringFormModal from '../../components/recurring/RecurringFormModal';
import ConfirmModal from '../../components/modal/ConfirmModal';

const money = (value) => `$${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const RecurringPage = () => {
    const navigate = useNavigate();
    const [schedules, setSchedules] = useState([]);
    const [savedClients, setSavedClients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const { loading: busy, run: runAction } = useAsyncAction();

    const fetchAll = useCallback(async () => {
        setLoading(true);
        try {
            const [rec, clients] = await Promise.all([
                axiosInstance.get(API_PATHS.RECURRING.GET_ALL, { skipAuthRedirect: true }),
                axiosInstance.get(API_PATHS.CLIENTS.GET_ALL, { skipAuthRedirect: true }).catch(() => ({ data: [] })),
            ]);
            setSchedules(rec.data || []);
            setSavedClients(clients.data || []);
        } catch {
            toast.error('Failed to load recurring schedules');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchAll(); }, [fetchAll]);

    const toggleActive = (schedule) => {
        runAction(async (signal) => {
            try {
                await axiosInstance.put(API_PATHS.RECURRING.UPDATE(schedule._id), { active: !schedule.active }, { signal, skipAuthRedirect: true });
                toast.success(schedule.active ? 'Schedule paused' : 'Schedule resumed');
                fetchAll();
            } catch (err) {
                toast.error(err.response?.data?.message || 'Could not update schedule');
            }
        });
    };

    const handleDelete = () => {
        if (!deleting) return;
        runAction(async (signal) => {
            try {
                await axiosInstance.delete(API_PATHS.RECURRING.DELETE(deleting._id), { signal, skipAuthRedirect: true });
                toast.success('Schedule deleted');
                setDeleting(null);
                fetchAll();
            } catch (err) {
                toast.error(err.response?.data?.message || 'Could not delete schedule');
            }
        });
    };

    const activeCount = schedules.filter((s) => s.active).length;

    return (
        <div className="max-w-6xl mx-auto py-6 px-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-blue-900">Recurring invoices</h1>
                    <p className="mt-1 text-sm text-slate-500">Set it once — invoices are created and emailed automatically.</p>
                </div>
                <button
                    type="button"
                    onClick={() => { setEditing(null); setShowForm(true); }}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-blue-950 hover:bg-[#e8851c]"
                >
                    <Plus className="h-4 w-4" /> New schedule
                </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Active schedules</p>
                    <p className="mt-2 text-2xl font-bold text-blue-900">{activeCount}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Invoices generated</p>
                    <p className="mt-2 text-2xl font-bold text-blue-900">{schedules.reduce((s, x) => s + (x.createdCount || 0), 0)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Next run</p>
                    <p className="mt-2 text-lg font-bold text-blue-900">
                        {schedules.filter((s) => s.active).length
                            ? moment(Math.min(...schedules.filter((s) => s.active).map((s) => new Date(s.nextRunAt).getTime()))).format('DD/MM/YYYY')
                            : '—'}
                    </p>
                </div>
            </div>

            {loading ? (
                <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-blue-900" /></div>
            ) : schedules.length === 0 ? (
                <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white py-16 text-center">
                    <RefreshCw className="h-10 w-10 text-slate-300" />
                    <p className="mt-3 font-semibold text-blue-900">No recurring schedules yet</p>
                    <p className="mt-1 text-sm text-slate-500">Create one to bill a client weekly, monthly, or quarterly without lifting a finger.</p>
                    <button onClick={() => setShowForm(true)} className="mt-5 h-10 rounded-lg bg-primary px-4 text-sm font-bold text-blue-950">Create your first schedule</button>
                </div>
            ) : (
                <div className="space-y-3">
                    {schedules.map((s) => {
                        const amount = (s.items || []).reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0) * (1 + (Number(i.taxPercent) || 0) / 100), 0);
                        return (
                            <div key={s._id} className={`rounded-2xl border bg-white p-5 ${s.active ? 'border-slate-200' : 'border-slate-200 opacity-70'}`}>
                                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h2 className="font-bold text-blue-900">{s.billingTo?.clientName || 'Client'}</h2>
                                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${s.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                                                {s.active ? 'Active' : 'Paused'}
                                            </span>
                                            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-blue-900">{s.frequency}</span>
                                        </div>
                                        <p className="mt-1 text-xs text-slate-500">{s.billingTo?.email || 'No client email'} · {money(amount)} per invoice</p>
                                        <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                                            <span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" /> Next: {moment(s.nextRunAt).format('DD/MM/YYYY')}</span>
                                            <span>Generated: {s.createdCount || 0}</span>
                                            {s.autoEmail && <span>Auto-emails client</span>}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button onClick={() => toggleActive(s)} disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-blue-900 hover:bg-slate-50 disabled:opacity-60">
                                            {s.active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                                            {s.active ? 'Pause' : 'Resume'}
                                        </button>
                                        {s.clientId && (
                                            <button onClick={() => navigate(`/clients/${s.clientId._id || s.clientId}`)} className="rounded-lg p-2 text-blue-600 hover:bg-blue-50" title="View client"><ArrowUpRight className="h-4 w-4" /></button>
                                        )}
                                        <button onClick={() => { setEditing(s); setShowForm(true); }} className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50" title="Edit schedule"><Edit className="h-4 w-4" /></button>
                                        <button onClick={() => setDeleting(s)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" title="Delete schedule"><Trash2 className="h-4 w-4" /></button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <RecurringFormModal
                open={showForm}
                schedule={editing}
                savedClients={savedClients}
                onClose={() => setShowForm(false)}
                onSaved={fetchAll}
            />
            <ConfirmModal
                open={Boolean(deleting)}
                title="Delete schedule?"
                description={`Stop generating recurring invoices for ${deleting?.billingTo?.clientName || 'this client'}? Already-created invoices stay intact.`}
                onConfirm={handleDelete}
                onCancel={() => setDeleting(null)}
                loading={busy}
            />
        </div>
    );
};

export default RecurringPage;
