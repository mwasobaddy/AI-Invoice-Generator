import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Users, Edit, Trash2, FileText, Loader2, ArrowUpRight } from 'lucide-react';
import { toast } from 'react-hot-toast';
import axiosInstance from '../../utils/axiosinstance';
import { API_PATHS } from '../../utils/apiPaths';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import ClientFormModal from '../../components/clients/ClientFormModal';
import ConfirmModal from '../../components/modal/ConfirmModal';

const money = (value) => `$${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const ClientsPage = () => {
    const navigate = useNavigate();
    const [clients, setClients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [showForm, setShowForm] = useState(false);
    const [editingClient, setEditingClient] = useState(null);
    const [deletingClient, setDeletingClient] = useState(null);
    const { loading: deleting, run: runDelete } = useAsyncAction();

    const fetchClients = useCallback(async () => {
        setLoading(true);
        try {
            const { data } = await axiosInstance.get(API_PATHS.CLIENTS.GET_ALL, { skipAuthRedirect: true });
            setClients(data || []);
        } catch {
            toast.error('Failed to load clients');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchClients(); }, [fetchClients]);

    const filtered = clients.filter((c) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return [c.name, c.email, c.phone].some((v) => String(v || '').toLowerCase().includes(q));
    });

    const totalOutstanding = clients.reduce((sum, c) => sum + (Number(c.totalOutstanding) || 0), 0);

    const handleDelete = () => {
        if (!deletingClient || deleting) return;
        runDelete(async (signal) => {
            try {
                await axiosInstance.delete(API_PATHS.CLIENTS.DELETE(deletingClient._id), { signal, skipAuthRedirect: true });
                toast.success('Client removed');
                setDeletingClient(null);
                fetchClients();
            } catch (err) {
                toast.error(err.response?.data?.message || 'Failed to delete client');
            }
        });
    };

    return (
        <div className="max-w-6xl mx-auto py-6 px-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-blue-900">Clients</h1>
                    <p className="mt-1 text-sm text-slate-500">Manage the people you invoice and track what they owe.</p>
                </div>
                <button
                    type="button"
                    onClick={() => { setEditingClient(null); setShowForm(true); }}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-blue-950 hover:bg-[#e8851c]"
                >
                    <Plus className="h-4 w-4" /> Add client
                </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Saved clients</p>
                    <p className="mt-2 text-2xl font-bold text-blue-900">{clients.length}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total invoices</p>
                    <p className="mt-2 text-2xl font-bold text-blue-900">{clients.reduce((s, c) => s + (c.invoiceCount || 0), 0)}</p>
                </div>
                <div className="rounded-xl border border-orange-200 bg-orange-50/60 p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">Outstanding</p>
                    <p className="mt-2 text-2xl font-bold text-blue-900">{money(totalOutstanding)}</p>
                </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
                    <div className="relative flex-1 max-w-sm">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            id="client-search"
                            name="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search clients…"
                            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-blue-900 placeholder:text-slate-400 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                        />
                    </div>
                </div>

                {loading ? (
                    <div className="flex items-center justify-center py-16 text-slate-500"><Loader2 className="h-6 w-6 animate-spin" /></div>
                ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center py-16 text-center">
                        <Users className="h-10 w-10 text-slate-300" />
                        <p className="mt-3 font-semibold text-blue-900">{clients.length ? 'No matching clients' : 'No clients yet'}</p>
                        <p className="mt-1 text-sm text-slate-500">
                            {clients.length ? 'Try a different search.' : 'Add a client or create an invoice — clients are saved automatically.'}
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    <th className="px-5 py-3">Client</th>
                                    <th className="px-5 py-3">Invoices</th>
                                    <th className="px-5 py-3">Total billed</th>
                                    <th className="px-5 py-3">Outstanding</th>
                                    <th className="px-5 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filtered.map((client) => (
                                    <tr key={client._id} className="hover:bg-slate-50/70">
                                        <td className="px-5 py-4">
                                            <button onClick={() => navigate(`/clients/${client._id}`)} className="text-left group">
                                                <p className="font-semibold text-blue-900 group-hover:underline flex items-center gap-1">
                                                    {client.name} <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                                                </p>
                                                <p className="text-xs text-slate-500">{client.email || client.phone || '—'}</p>
                                            </button>
                                        </td>
                                        <td className="px-5 py-4 text-slate-700">{client.invoiceCount || 0}</td>
                                        <td className="px-5 py-4 text-slate-700">{money(client.totalBilled)}</td>
                                        <td className="px-5 py-4 font-semibold text-blue-900">{money(client.totalOutstanding)}</td>
                                        <td className="px-5 py-4 text-right">
                                            <div className="inline-flex items-center gap-1">
                                                <button onClick={() => navigate(`/clients/${client._id}`)} className="p-2 rounded-lg hover:bg-blue-100 text-blue-600" title="View invoices"><FileText className="h-4 w-4" /></button>
                                                <button onClick={() => { setEditingClient(client); setShowForm(true); }} className="p-2 rounded-lg hover:bg-emerald-100 text-emerald-600" title="Edit client"><Edit className="h-4 w-4" /></button>
                                                <button onClick={() => setDeletingClient(client)} className="p-2 rounded-lg hover:bg-red-100 text-red-600" title="Delete client"><Trash2 className="h-4 w-4" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <ClientFormModal
                open={showForm}
                client={editingClient}
                onClose={() => setShowForm(false)}
                onSaved={fetchClients}
            />
            <ConfirmModal
                open={Boolean(deletingClient)}
                title="Delete client?"
                description={`Remove ${deletingClient?.name || 'this client'} from your directory? Existing invoices will not be changed.`}
                onConfirm={handleDelete}
                onCancel={() => setDeletingClient(null)}
                loading={deleting}
            />
        </div>
    );
};

export default ClientsPage;
