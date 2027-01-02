import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import moment from 'moment';
import { AlertCircle, Loader2, Printer, Download, CreditCard, CheckCircle2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { API_BASE_URL, API_PATHS } from '../../utils/apiPaths';
import Button from '../../components/ui/Button';
import { useAsyncAction } from '../../hooks/useAsyncAction';

const formatCurrency = (value) => `$${(Number(value) || 0).toLocaleString(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})}`;

const ShareInvoicePage = () => {
  const { id, token } = useParams();
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { loading: downloadingPdf, run: runDownloadPdf } = useAsyncAction();
  const { loading: paying, run: runPay } = useAsyncAction();
  const justPaid = new URLSearchParams(window.location.search).get('paid') === '1';
  const viewRecorded = useRef(false);

  useEffect(() => {
    const fetchSharedInvoice = async () => {
      setLoading(true);
      setError('');
      try {
        const response = await axios.get(
          `${API_BASE_URL}/${API_PATHS.INVOICE.SHARE_INVOICE(id, token)}`,
          { timeout: 30000 }
        );
        setInvoice(response.data);
        if (!viewRecorded.current) {
          viewRecorded.current = true;
          axios.post(
            `${API_BASE_URL}/${API_PATHS.INVOICE.RECORD_SHARE_VIEW(id, token)}`,
            {},
            { timeout: 10000 }
          ).catch(() => { /* view tracking is best-effort */ });
        }
      } catch (err) {
        console.error('Error loading shared invoice:', err);
        const status = err.response?.status;
        setError(
          status === 404
            ? 'This invoice could not be found.'
            : 'This invoice link is invalid or has expired. Please request a new link from the sender.'
        );
      } finally {
        setLoading(false);
      }
    };

    if (id && token) {
      fetchSharedInvoice();
    } else {
      setError('This invoice link is invalid or has expired.');
      setLoading(false);
    }
  }, [id, token]);

  const handlePrint = () => window.print();

  const handlePayOnline = () => {
    if (!invoice || paying) return;
    runPay(async () => {
      try {
        const { data } = await axios.post(
          `${API_BASE_URL}/${API_PATHS.INVOICE.PAY_SHARED_INVOICE(id, token)}`,
          {},
          { timeout: 30000 }
        );
        if (!data?.url) throw new Error('No checkout URL');
        window.location.assign(data.url);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Could not start online payment');
      }
    });
  };

  const handleDownloadPdf = () => {
    if (!invoice || downloadingPdf) return;
    runDownloadPdf(async () => {
      try {
        const { generateInvoicePdf } = await import('../../utils/invoicePdf');
        await generateInvoicePdf(invoice, {
          branding: invoice.showBranding !== false,
          shareUrl: window.location.href,
        });
      } catch (err) {
        console.error('PDF generation failed:', err);
      }
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-blue-900 mx-auto mb-3" />
          <p className="text-sm text-slate-600">Loading invoice...</p>
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 max-w-md w-full">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 mb-2">Invoice unavailable</h1>
          <p className="text-slate-600 mb-2">{error || 'This invoice link is invalid or has expired.'}</p>
          {invoice?.showBranding !== false && (
            <p className="text-xs text-slate-400">Created with AI Invoice App</p>
          )}
        </div>
      </div>
    );
  }

  const showBranding = invoice.showBranding !== false;
  const billingFrom = invoice.billingFrom || {};
  const billingTo = invoice.billingTo || {};
  const isPaid = invoice.status === 'paid';
  const subTotal = invoice.subTotal ?? invoice.subtotal ?? 0;
  const taxTotal = invoice.taxTotal ?? invoice.tax ?? 0;

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 print:hidden">
          <div className="flex items-center gap-2">
            {!showBranding && invoice.businessLogo ? (
              <img src={invoice.businessLogo} alt="Business logo" className="h-9 w-9 rounded-lg border border-slate-200 bg-white object-contain p-1" />
            ) : (
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-orange-500 text-white font-bold text-lg">
                A
              </span>
            )}
            <div>
              <p className="text-sm font-semibold text-slate-900">AI Invoice App</p>
              <p className="text-xs text-slate-500">Shared invoice</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isPaid && invoice.paymentEnabled && (
              <Button onClick={handlePayOnline} icon={CreditCard} isLoading={paying}>
                {paying ? 'Opening checkout…' : `Pay ${formatCurrency(invoice.total)}`}
              </Button>
            )}
            <Button onClick={handlePrint} variant="secondary" icon={Printer}>
              Print
            </Button>
            <Button onClick={handleDownloadPdf} variant="secondary" icon={Download} isLoading={downloadingPdf}>
              {downloadingPdf ? 'Preparing PDF...' : 'Download PDF'}
            </Button>
          </div>
        </div>

        {justPaid && (
          <div role="status" className="mb-5 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900 print:hidden">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            <span><strong>Payment received.</strong> A receipt has been emailed to you. Thank you!</span>
          </div>
        )}

        {/* Invoice Card */}
        <div id="shared-invoice" className="bg-white rounded-2xl shadow-lg p-8 print:shadow-none print:p-0">
          {/* Invoice Header */}
          <div className="flex justify-between items-start mb-8">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">INVOICE</h1>
              <p className="text-gray-600">#{invoice.invoiceNumber}</p>
            </div>
            <div className="text-right">
              <div className="mb-2">
                <span className="text-sm font-medium text-gray-500">Status</span>
              </div>
              <span
                className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${
                  isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                }`}
              >
                {isPaid ? 'PAID' : 'UNPAID'}
              </span>
              {isPaid && invoice.paidAt && (
                <p className="mt-2 text-xs text-gray-500">Paid on {moment(invoice.paidAt).format('DD/MM/YYYY')}</p>
              )}
            </div>
          </div>

          {/* Bill From / Bill To */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
            <div>
              <h2 className="text-sm font-semibold text-gray-500 mb-3 uppercase tracking-wide">
                BILL FROM
              </h2>
              <div className="space-y-1">
                <p className="font-semibold text-gray-900">
                  {billingFrom.businessName || invoice.user?.businessName || invoice.user?.name}
                </p>
                {billingFrom.address && <p className="text-gray-600">{billingFrom.address}</p>}
                {billingFrom.email && <p className="text-gray-600">{billingFrom.email}</p>}
                {billingFrom.phone && <p className="text-gray-600">{billingFrom.phone}</p>}
              </div>
            </div>

            <div className="md:text-right">
              <h2 className="text-sm font-semibold text-gray-500 mb-3 uppercase tracking-wide">
                BILL TO
              </h2>
              <div className="space-y-1">
                <p className="font-semibold text-gray-900">
                  {billingTo.clientName}
                </p>
                {(billingTo.address || billingTo.clientAddress) && (
                  <p className="text-gray-600">{billingTo.address || billingTo.clientAddress}</p>
                )}
                {(billingTo.email || billingTo.clientEmail) && (
                  <p className="text-gray-600">{billingTo.email || billingTo.clientEmail}</p>
                )}
                {billingTo.phone && <p className="text-gray-600">{billingTo.phone}</p>}
              </div>
            </div>
          </div>

          {/* Invoice Meta */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div>
              <h3 className="text-sm font-semibold text-gray-500 mb-2 uppercase tracking-wide">
                INVOICE DATE
              </h3>
              <p className="text-gray-900">
                {invoice.invoiceDate ? moment(invoice.invoiceDate).format('DD/MM/YYYY') : '—'}
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-500 mb-2 uppercase tracking-wide">
                DUE DATE
              </h3>
              <p className="text-gray-900">
                {invoice.dueDate ? moment(invoice.dueDate).format('DD/MM/YYYY') : '—'}
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-500 mb-2 uppercase tracking-wide">
                PAYMENT TERMS
              </h3>
              <p className="text-gray-900">{invoice.paymentTerms || '—'}</p>
            </div>
          </div>

          {/* Items Table */}
          <div className="mb-8">
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <div className="bg-gray-50 grid grid-cols-4 gap-4 p-4 font-semibold text-gray-700 text-sm uppercase tracking-wide">
                <div>ITEM</div>
                <div className="text-center">QTY</div>
                <div className="text-right">PRICE</div>
                <div className="text-right">TOTAL</div>
              </div>
              {(invoice.items || []).map((item, index) => {
                const unitPrice = item.unitPrice ?? item.price ?? 0;
                const itemTotal = item.total ?? unitPrice * item.quantity;
                return (
                  <div
                    key={index}
                    className="grid grid-cols-4 gap-4 p-4 border-t border-gray-100"
                  >
                    <div className="font-medium text-gray-900">{item.name}</div>
                    <div className="text-center text-gray-600">{item.quantity}</div>
                    <div className="text-right text-gray-600">{formatCurrency(unitPrice)}</div>
                    <div className="text-right font-semibold text-gray-900">{formatCurrency(itemTotal)}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Totals */}
          <div className="flex justify-end mb-8">
            <div className="w-full max-w-sm space-y-3">
              <div className="flex justify-between py-2">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-semibold text-gray-900">{formatCurrency(subTotal)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-gray-600">Tax</span>
                <span className="font-semibold text-gray-900">{formatCurrency(taxTotal)}</span>
              </div>
              <div className="border-t border-gray-200 pt-3">
                <div className="flex justify-between">
                  <span className="text-lg font-bold text-gray-900">Total</span>
                  <span className="text-lg font-bold text-gray-900">{formatCurrency(invoice.total)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Notes */}
          {invoice.notes && (
            <div>
              <h3 className="text-sm font-semibold text-gray-500 mb-3 uppercase tracking-wide">
                NOTES
              </h3>
              <p className="text-gray-700 whitespace-pre-wrap">{invoice.notes}</p>
            </div>
          )}
        </div>

        {showBranding && (
          <p className="text-center text-xs text-slate-400 mt-6 print:hidden">
            Created with AI Invoice App
          </p>
        )}
      </div>

      <style>
        {`
          @page {
            size: auto;
            margin: 12mm;
          }
          @media print {
            body {
              visibility: hidden;
              background: #ffffff;
            }
            #shared-invoice, #shared-invoice * {
              visibility: visible;
            }
            #shared-invoice {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
            }
          }
        `}
      </style>
    </div>
  );
};

export default ShareInvoicePage;
