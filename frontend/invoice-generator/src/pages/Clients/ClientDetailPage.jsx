import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit, FileText, Loader2, AlertCircle } from 'lucide-react';
import { toast } from 'react-hot-toast';
import moment from 'moment';
import axiosInstance from '../../utils/axiosinstance';
import { API_PATHS } from '../../utils/apiPaths';
import Button from '../../components/ui/Button';
import ClientFormModal from '../../components/clients/ClientFormModal';

const money = (value) => `$${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const ClientDetailPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showEdit, setShowEdit] = useState(false);

    const fetchClient = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const { data: res } = await axiosInstance.get(API_PATHS.CLIENTS.GET_INVOICES(id), { skipAuthRedirect: true });
            setData(res);
        } catch (err) {
            setError(err.response?.data?.message || 'Client not found');
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => { fetchClient(); }, [fetchClient]);

    if (loading) {
        return <div className="flex justify-center py-20"><Loader2 className="h-7 w-7 animate-spin text-blue-900" /></div>;
    }
    if (error || !data) {
        return (
            <div className="max-w-xl mx-auto py-16 text-center">
                <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
                <p className="mt-3 text-lg font-semibold text-blue-900">{error || 'Client not found'}</p>
                <Button className="mt-5" onClick={() => navigate('/clients')}>Back to clients</Button>
            </div>
        );
    }

    const { client, invoices, stats } = data;

    return (
        <div className="max-w-5xl mx-auto py-6 px-4">
            <div className="flex items-center gap-3 mb-6">
                <Button variant="ghost" onClick={() => navigate('/clients')} className="p-2"><ArrowLeft className="h-5 w-5" /></Button>
                <div className="flex-1">
                    <h1 className="text-2xl font-bold text-blue-900">{client.name}</h1>
                    <p className="text-sm text-slate-500">{client.email || client.phone || 'No contact details'}</p>
                </div>
                <Button variant="secondary" onClick={() => setShowEdit(true)} icon={Edit}>Edit client</Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Invoices</p>
                    <p className="mt-2 text-2xl font-bold text-blue-900">{stats.invoiceCount}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total billed</p>
                    <p className="mt-2 text-2xl font-bold text-blue-900">{money(stats.totalBilled)}</p>
                </div>
                <div className="rounded-xl border border-orange-200 bg-orange-50/60 p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">Outstanding</p>
                    <p className="mt-2 text-2xl font-bold text-blue-900">{money(stats.totalOutstanding)}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div className="rounded-xl border border-slate-200 bg-white p-5 md:col-span-1">
                    <h2 className="text-sm font-bold text-blue-900 mb-3">Details</h2>
                    <dl className="space-y-2 text-xs">
                        {[['Email', client.email], ['Phone', client.phone], ['Address', client.address], ['Notes', client.notes]].map(([label, value]) => value && (
                            <div key={label}>
                                <dt className="font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
                                <dd className="mt-0.5 text-sm text-slate-700 whitespace-pre-line">{value}</dd>
                            </div>
                        ))}
                    </dl>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden md:col-span-2">
                    <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
                        <FileText className="h-4 w-4 text-blue-900" />
                        <h2 className="text-sm font-bold text-blue-900">Invoice history</h2>
                    </div>
                    {invoices.length === 0 ? (
                        <p className="py-12 text-center text-sm text-slate-500">No invoices for this client yet.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                                        <th className="px-5 py-3">Invoice</th>
                                        <th className="px-5 py-3">Due</th>
                                        <th className="px-5 py-3">Total</th>
                                        <th className="px-5 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {invoices.map((inv) => (
                                        <tr key={inv._id} className="hover:bg-slate-50/70">
                                            <td className="px-5 py-3.5">
                                                <button onClick={() => navigate(`/invoices/${inv._id}`)} className="font-semibold text-blue-900 hover:underline">
                                                    #{inv.invoiceNumber}
                                                </button>
                                            </td>
                                            <td className="px-5 py-3.5 text-slate-600">{moment(inv.dueDate).format('DD/MM/YYYY')}</td>
                                            <td className="px-5 py-3.5 text-slate-700">{money(inv.total)}</td>
                                            <td className="px-5 py-3.5">
                                                <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${inv.status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                                                    {inv.status === 'paid' ? 'Paid' : 'Unpaid'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            <ClientFormModal open={showEdit} client={client} onClose={() => setShowEdit(false)} onSaved={() => { fetchClient(); toast.success('Client updated'); }} />
        </div>
    );
};

export default ClientDetailPage;
