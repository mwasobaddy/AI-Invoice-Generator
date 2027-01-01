import LegalPage from './LegalPage';

const Privacy = () => (
  <LegalPage
    title="Privacy Policy"
    subtitle="A plain-language overview of how this app handles your information."
  >
    <section className="space-y-2">
      <h2 className="text-lg font-bold text-blue-900">Information you provide</h2>
      <p>
        When you create an account, we store the name, email address, and password details needed to
        sign you in. When you use the app, we store the business, client, and invoice information you
        enter, along with any text you paste into AI-assisted features.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="text-lg font-bold text-blue-900">How it is used</h2>
      <p>
        Your information is used to provide the app's features: saving your account and profile,
        creating and managing invoices, generating AI-assisted text from input you submit, and
        sending password reset links when requested. We do not sell your personal information.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="text-lg font-bold text-blue-900">Third-party services</h2>
      <p>
        The app may use third-party providers for hosting, authentication, email delivery, and AI
        text processing. Those providers process data only as needed to deliver their services to
        the app.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="text-lg font-bold text-blue-900">Your choices</h2>
      <p>
        You can update your profile details from the Profile page at any time. If you have questions
        about your data or want to request its removal, contact us at{' '}
        <a href="mailto:kelvinramsiel@gmail.com" className="font-semibold text-blue-900 underline hover:text-blue-700">
          kelvinramsiel@gmail.com
        </a>
        .
      </p>
    </section>

    <p className="border-t border-slate-200 pt-6 text-sm text-slate-500">
      This summary describes general practices and may be updated as the app evolves.
    </p>
  </LegalPage>
);

export default Privacy;
