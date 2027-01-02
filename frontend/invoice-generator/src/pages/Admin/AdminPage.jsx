import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Search, Loader2, RotateCcw, ArrowLeft } from 'lucide-react';
import { toast } from 'react-hot-toast';
import moment from 'moment';
import axiosInstance from '../../utils/axiosinstance';
import { API_PATHS } from '../../utils/apiPaths';
import { useAsyncAction } from '../../hooks/useAsyncAction';

const money = (v) => `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const AdminPage = () => {
    const [overview, setOverview] = useState(null);
    const [users, setUsers] = useState([]);
    const [audit, setAudit] = useState([]);
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [forbidden, setForbidden] = useState(false);
    const { loading: busy, run } = useAsyncAction();

    const load = useCallback(async (q = '') => {
        setLoading(true);
        try {
            const [ov, us, au] = await Promise.all([
                axiosInstance.get(API_PATHS.ADMIN.OVERVIEW, { skipAuthRedirect: true }),
                axiosInstance.get(`${API_PATHS.ADMIN.USERS}?q=${encodeURIComponent(q)}`, { skipAuthRedirect: true }),
                axiosInstance.get(API_PATHS.ADMIN.AUDIT, { skipAuthRedirect: true }).catch(() => ({ data: [] })),
            ]);
            setOverview(ov.data);
            setUsers(us.data || []);
            setAudit(au.data || []);
            setForbidden(false);
        } catch (err) {
            if (err.response?.status === 403) setForbidden(true);
            else toast.error('Failed to load admin data');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    useEffect(() => {
        const timer = setTimeout(() => load(query), 250);
        return () => clearTimeout(timer);
    }, [query, load]);

    const changePlan = (user, plan) => run(async (signal) => {
        try {
            await axiosInstance.post(API_PATHS.ADMIN.SET_PLAN(user._id), { plan }, { signal, skipAuthRedirect: true });
            toast.success(`${user.email} is now on ${plan}`);
            load(query);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update plan');
        }
    });

    const resetUsage = (user) => run(async (signal) => {
        try {
            await axiosInstance.post(API_PATHS.ADMIN.RESET_USAGE(user._id), {}, { signal, skipAuthRedirect: true });
            toast.success(`Usage reset for ${user.email}`);
            load(query);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to reset usage');
        }
    });

    if (forbidden) {
        return (
            <div className="max-w-xl mx-auto py-16 text-center">
                <ShieldAlert className="h-12 w-12 text-red-500 mx-auto" />
                <h1 className="mt-4 text-xl font-bold text-blue-900">Admin access required</h1>
                <p className="mt-2 text-sm text-slate-500">Your email is not in the ADMIN_EMAILS allowlist.</p>
                <Link to="/dashboard" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-900 hover:underline">
                    <ArrowLeft className="h-4 w-4" /> Back to dashboard
                </Link>
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto py-6 px-4">
            <div className="flex items-center gap-3 mb-6">
                <Link to="/dashboard" className="rounded-lg p-2 hover:bg-slate-100 text-blue-900" aria-label="Back to dashboard"><ArrowLeft className="h-5 w-5" /></Link>
                <div>
                    <h1 className="text-2xl font-bold text-blue-900">Admin overview</h1>
                    <p className="text-sm text-slate-500">Manage plans, usage, and review admin actions.</p>
                </div>
            </div>

            {loading && !overview ? (
                <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-blue-900" /></div>
            ) : (
                <>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                        <div className="rounded-xl border border-slate-200 bg-white p-5">
                            <p className="text-xs font-semibold uppercase text-slate-400">Users</p>
                            <p className="mt-2 text-2xl font-bold text-blue-900">{overview?.totalUsers || 0}</p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-5">
                            <p className="text-xs font-semibold uppercase text-slate-400">Plan split</p>
                            <p className="mt-2 text-sm font-bold text-blue-900">
                                Free {overview?.planBreakdown?.free || 0} · Pro {overview?.planBreakdown?.pro || 0} · Business {overview?.planBreakdown?.business || 0}
                            </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-5">
                            <p className="text-xs font-semibold uppercase text-slate-400">Invoices / billed</p>
                            <p className="mt-2 text-lg font-bold text-blue-900">{overview?.invoices?.count || 0} · {money(overview?.invoices?.totalBilled)}</p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-white p-5">
                            <p className="text-xs font-semibold uppercase text-slate-400">Active recurring</p>
                            <p className="mt-2 text-2xl font-bold text-blue-900">{overview?.activeRecurring || 0}</p>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden mb-8">
                        <div className="border-b border-slate-100 px-5 py-4">
                            <div className="relative max-w-sm">
                                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    id="admin-user-search"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Search users by email…"
                                    className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm text-blue-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                                />
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                                        <th className="px-5 py-3">User</th>
                                        <th className="px-5 py-3">Plan</th>
                                        <th className="px-5 py-3">This month</th>
                                        <th className="px-5 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {users.map((u) => (
                                        <tr key={u._id}>
                                            <td className="px-5 py-3.5">
                                                <p className="font-semibold text-blue-900">{u.name || '—'}</p>
                                                <p className="text-xs text-slate-500">{u.email}</p>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <select
                                                    aria-label={`Plan for ${u.email}`}
                                                    value={u.plan}
                                                    disabled={busy}
                                                    onChange={(e) => changePlan(u, e.target.value)}
                                                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm font-semibold text-blue-900 disabled:opacity-60"
                                                >
                                                    <option value="free">Free</option>
                                                    <option value="pro">Pro</option>
                                                    <option value="business">Business</option>
                                                </select>
                                            </td>
                                            <td className="px-5 py-3.5 text-xs text-slate-600">
                                                {u.usage?.invoices || 0} invoices · {u.usage?.aiCalls || 0} AI
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <button
                                                    onClick={() => resetUsage(u)}
                                                    disabled={busy}
                                                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-blue-900 hover:bg-slate-50 disabled:opacity-60"
                                                >
                                                    <RotateCcw className="h-3.5 w-3.5" /> Reset usage
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    {users.length === 0 && <tr><td colSpan={4} className="px-5 py-10 text-center text-slate-500">No users found.</td></tr>}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                        <div className="border-b border-slate-100 px-5 py-4">
                            <h2 className="text-sm font-bold text-blue-900">Recent admin actions</h2>
                        </div>
                        {audit.length === 0 ? (
                            <p className="py-8 text-center text-sm text-slate-500">No admin actions yet.</p>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {audit.slice(0, 20).map((log) => (
                                    <div key={log._id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                                        <span className="text-slate-700">
                                            <strong className="text-blue-900">{log.adminEmail}</strong> {log.action} on{' '}
                                            <strong>{log.targetEmail}</strong>
                                            {log.before && log.after ? ` (${JSON.stringify(log.before)} → ${JSON.stringify(log.after)})` : ''}
                                        </span>
                                        <span className="text-slate-400">{moment(log.createdAt).format('DD/MM/YYYY HH:mm')}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};

export default AdminPage;
