import React, { useState, useEffect } from 'react';
import { X, Mail, Send } from 'lucide-react';
import axiosInstance from '../../utils/axiosinstance';
import { API_PATHS } from '../../utils/apiPaths';
import { toast } from 'react-hot-toast';
import Button from '../ui/Button';
import InputField from '../ui/InputField';
import TextareaField from '../ui/TextareaField';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EmailInvoiceModal = ({ open, invoice, onClose }) => {
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [showBranding, setShowBranding] = useState(true);

  useEffect(() => {
    if (open && invoice) {
      setTo(invoice.billingTo?.email || invoice.billTo?.clientEmail || '');
      setMessage('');
      setShowBranding(invoice.showBranding !== false);
    }
  }, [open, invoice]);

  const handleClose = () => {
    if (sending) return;
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!invoice || sending) return;

    const recipient = to.trim();
    if (!EMAIL_REGEX.test(recipient)) {
      toast.error('Please enter a valid recipient email address.');
      return;
    }

    setSending(true);
    try {
      const response = await axiosInstance.post(
        API_PATHS.INVOICE.SEND_EMAIL(invoice._id),
        { to: recipient, message: message.trim() },
        { skipAuthRedirect: true }
      );
      setShowBranding(response.data?.showBranding !== false);
      toast.success(response.data?.message || 'Invoice sent successfully');
      setMessage('');
      onClose();
    } catch (error) {
      console.error('Error sending invoice email:', error);
      const status = error.response?.status;
      let errorMessage = error.response?.data?.message || 'Failed to send invoice email';
      if (status === 503) {
        errorMessage = 'Email delivery is not configured on the server yet.';
      }
      toast.error(errorMessage);
    } finally {
      setSending(false);
    }
  };

  if (!open || !invoice) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-lg mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-gray-900">Email Invoice</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={sending}
            className="p-1 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
            aria-label="Close"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <p className="text-sm text-gray-600 mb-5">
          Send invoice <span className="font-semibold text-gray-900">#{invoice.invoiceNumber}</span> with a
          secure view link to your client.
        </p>

        {showBranding && (
          <p className="mb-5 rounded-lg bg-slate-50 py-2.5 text-center text-xs text-slate-400">
            Created with AI Invoice App
          </p>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <InputField
              label="Recipient email"
              name="to"
              type="email"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="client@example.com"
              required
              disabled={sending}
            />
          </div>

          <div className="mb-6">
            <TextareaField
              label="Personal message (optional)"
              name="message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Hi! Please find your invoice attached below..."
              rows={5}
              disabled={sending}
            />
          </div>

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={handleClose}
              disabled={sending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              icon={Send}
              isLoading={sending}
              disabled={!EMAIL_REGEX.test(to.trim())}
            >
              {sending ? 'Sending...' : 'Send Invoice'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EmailInvoiceModal;
