import { Mail } from 'lucide-react';
import LegalPage from './LegalPage';

const Contact = () => (
  <LegalPage
    title="Contact"
    subtitle="Questions, feedback, or something not working? Send us a note."
  >
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-blue-900">Email us</h2>
      <p>
        The best way to reach us is by email. Include a short description of what you need, and if
        it's about a specific invoice or account, the email address associated with it.
      </p>
      <a
        href="mailto:kelvinramsiel@gmail.com"
        className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
      >
        <Mail className="h-4 w-4" aria-hidden="true" />
        kelvinramsiel@gmail.com
      </a>
    </section>

    <p className="border-t border-slate-200 pt-6 text-sm text-slate-500">
      Please do not include passwords or payment card details in your message.
    </p>
  </LegalPage>
);

export default Contact;
