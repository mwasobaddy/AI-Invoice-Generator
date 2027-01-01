import { ShieldCheck, Lock, FileCheck2, CreditCard } from 'lucide-react';

const PROOFS = [
    {
        icon: FileCheck2,
        title: 'You stay in control',
        text: 'AI drafts the fields; you review every line item, tax, and total before saving or sending.',
    },
    {
        icon: ShieldCheck,
        title: 'Private share links',
        text: 'Each invoice gets a signed link so clients see only their own invoice — no account required.',
    },
    {
        icon: CreditCard,
        title: 'Secure payments',
        text: 'Card payments are handled by Stripe Checkout; we never store card details.',
    },
    {
        icon: Lock,
        title: 'Your account, your data',
        text: 'Google or email sign-in, hashed passwords, and per-user ownership checks on every invoice.',
    },
];

const Testimonials = () => (
    <section className="w-full bg-white py-16 px-4" id="why-us">
        <div className="max-w-4xl mx-auto text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4">Built for getting paid, not busywork</h2>
            <p className="text-gray-500 text-lg">Practical safeguards and workflows for freelancers and small businesses.</p>
        </div>
        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {PROOFS.map((item) => (
                <div key={item.title} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
                    <item.icon className="h-6 w-6 text-blue-900 mb-3" aria-hidden="true" />
                    <h3 className="font-bold text-gray-900 mb-1.5">{item.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.text}</p>
                </div>
            ))}
        </div>
    </section>
);

export default Testimonials;
