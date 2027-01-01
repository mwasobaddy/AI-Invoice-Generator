import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import moment from 'moment';

const BLUE = [30, 58, 138];      // blue-900
const SLATE = [71, 85, 105];     // slate-600
const MUTED = [148, 163, 184];   // slate-400
const ORANGE = [255, 147, 36];   // #FF9324
const LIGHT = [248, 250, 252];

const money = (value) => `$${Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
})}`;

const dateLabel = (value) => (value ? moment(value).format('DD/MM/YYYY') : '—');

const loadLogoDataUrl = async (override) => {
    if (override) return override;
    try {
        const res = await fetch('/logo.webp');
        if (!res.ok) return null;
        const blob = await res.blob();
        return await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
        });
    } catch {
        return null;
    }
};

/**
 * Generate and download a branded PDF for an invoice.
 * `branding: false` removes the "Created with AI Invoice App" footer (Pro/Business).
 */
export const generateInvoicePdf = async (invoice, options = {}) => {
    const { shareUrl = '', branding = true } = options;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 44;
    let y = 48;

    // Header: logo + brand mark on left, INVOICE title on right
    const logo = await loadLogoDataUrl(branding === false ? invoice.businessLogo : null);
    if (logo) {
        try {
            const format = logo.startsWith('data:image/png') ? 'PNG'
                : logo.startsWith('data:image/webp') ? 'WEBP' : 'JPEG';
            doc.addImage(logo, format, margin, y - 8, 46, 46);
        } catch {
            doc.setFillColor(...BLUE);
            doc.roundedRect(margin, y - 8, 46, 46, 6, 6, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(18);
            doc.text('AI', margin + 23, y + 22, { align: 'center' });
        }
    } else {
        doc.setFillColor(...BLUE);
        doc.roundedRect(margin, y - 8, 46, 46, 6, 6, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(18);
        doc.text('AI', margin + 23, y + 22, { align: 'center' });
    }

    doc.setTextColor(...BLUE);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text('INVOICE', pageWidth - margin, y + 8, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...SLATE);
    doc.text(`#${invoice.invoiceNumber || ''}`, pageWidth - margin, y + 26, { align: 'right' });
    doc.text(`Status: ${invoice.status === 'paid' ? 'PAID' : 'UNPAID'}`, pageWidth - margin, y + 42, { align: 'right' });

    y += 58;
    doc.setDrawColor(...ORANGE);
    doc.setLineWidth(2);
    doc.line(margin, y, pageWidth - margin, y);
    y += 28;

    // Bill From / Bill To
    const from = invoice.billingFrom || {};
    const to = invoice.billingTo || {};
    const colWidth = (pageWidth - margin * 2 - 24) / 2;
    const rightX = margin + colWidth + 24;

    const drawParty = (title, party, x) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...MUTED);
        doc.text(title.toUpperCase(), x, y);
        let py = y + 16;
        doc.setFontSize(11);
        doc.setTextColor(...BLUE);
        const name = title === 'Bill From' ? (party.businessName || '') : (party.clientName || '');
        doc.setFont('helvetica', 'bold');
        doc.text(name || '—', x, py);
        py += 15;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(...SLATE);
        [party.address, party.email, party.phone].filter(Boolean).forEach((line) => {
            doc.text(String(line), x, py, { maxWidth: colWidth - 6 });
            py += 13;
        });
        return py;
    };

    const fromEnd = drawParty('Bill From', from, margin);
    const toEnd = drawParty('Bill To', to, rightX);
    y = Math.max(fromEnd, toEnd) + 16;

    // Meta strip
    doc.setFillColor(...LIGHT);
    doc.roundedRect(margin, y, pageWidth - margin * 2, 40, 6, 6, 'F');
    const meta = [
        ['Invoice Date', dateLabel(invoice.invoiceDate)],
        ['Due Date', dateLabel(invoice.dueDate)],
        ['Terms', invoice.paymentTerms || '—'],
    ];
    meta.forEach(([label, value], i) => {
        const x = margin + 14 + i * (colWidth + 4);
        doc.setFontSize(8);
        doc.setTextColor(...MUTED);
        doc.text(label.toUpperCase(), x, y + 15);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(...BLUE);
        doc.text(String(value), x, y + 30);
        doc.setFont('helvetica', 'normal');
    });
    y += 58;

    // Line items
    const rows = (invoice.items || []).map((item) => [
        item.name || '',
        String(item.quantity ?? 0),
        money(item.unitPrice),
        `${item.taxPercent ?? 0}%`,
        money(item.total),
    ]);
    autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Item', 'Qty', 'Unit Price', 'Tax', 'Total']],
        body: rows.length ? rows : [['No items', '—', '$0.00', '0%', '$0.00']],
        theme: 'grid',
        headStyles: { fillColor: BLUE, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
        bodyStyles: { fontSize: 9, textColor: SLATE, cellPadding: 8 },
        alternateRowStyles: { fillColor: LIGHT },
        columnStyles: {
            0: { cellWidth: 'auto' },
            1: { halign: 'center', cellWidth: 50 },
            2: { halign: 'right', cellWidth: 85 },
            3: { halign: 'right', cellWidth: 55 },
            4: { halign: 'right', cellWidth: 85, fontStyle: 'bold', textColor: BLUE },
        },
        styles: { lineColor: [226, 232, 240], lineWidth: 0.5 },
    });

    y = doc.lastAutoTable.finalY + 22;

    // Totals (right aligned)
    const totalX = pageWidth - margin;
    const labelX = totalX - 150;
    doc.setFontSize(10);
    doc.setTextColor(...SLATE);
    doc.text('Subtotal', labelX, y);
    doc.text(money(invoice.subTotal), totalX, y, { align: 'right' });
    y += 17;
    doc.text('Tax', labelX, y);
    doc.text(money(invoice.taxTotal), totalX, y, { align: 'right' });
    y += 8;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.8);
    doc.line(labelX, y, totalX, y);
    y += 20;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...BLUE);
    doc.text('Total', labelX, y);
    doc.text(money(invoice.total), totalX, y, { align: 'right' });
    y += 28;

    // Notes
    if (invoice.notes) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...MUTED);
        doc.text('NOTES', margin, y);
        y += 14;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(...SLATE);
        doc.text(String(invoice.notes), margin, y, { maxWidth: pageWidth - margin * 2 });
        y += 18;
    }

    if (shareUrl) {
        doc.setFontSize(8);
        doc.setTextColor(...MUTED);
        doc.text(`View online: ${shareUrl}`, margin, y, { maxWidth: pageWidth - margin * 2 });
    }

    // Subtle diagonal watermark for Free-plan invoices
    if (branding !== false) {
        doc.saveGraphicsState();
        doc.setTextColor(232, 238, 246);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(40);
        doc.text(
            'Created with AI Invoice App',
            pageWidth / 2,
            doc.internal.pageSize.getHeight() / 2,
            { align: 'center', angle: 35 }
        );
        doc.restoreGraphicsState();
    }

    // Footer
    const footerY = doc.internal.pageSize.getHeight() - 26;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(margin, footerY - 12, pageWidth - margin, footerY - 12);
    doc.setFontSize(8);
    if (branding !== false) {
        doc.setTextColor(...MUTED);
        doc.text('Created with AI Invoice App', margin, footerY);
    }
    doc.text(`Page ${doc.getNumberOfPages()}`, pageWidth - margin, footerY, { align: 'right' });

    doc.save(`Invoice-${invoice.invoiceNumber || 'draft'}.pdf`);
};
