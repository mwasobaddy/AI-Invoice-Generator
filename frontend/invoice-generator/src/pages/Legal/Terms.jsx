import LegalPage from './LegalPage';

const Terms = () => (
  <LegalPage
    title="Terms of Service"
    subtitle="Basic ground rules for using AI Invoice App."
  >
    <section className="space-y-2">
      <h2 className="text-lg font-bold text-blue-900">Using the app</h2>
      <p>
        By creating an account, you agree to use the app lawfully and to keep your login credentials
        secure. You are responsible for the activity that happens under your account.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="text-lg font-bold text-blue-900">Your invoice content</h2>
      <p>
        You are responsible for the accuracy of the invoices, client details, tax calculations, and
        other content you create with the app. AI-assisted features may produce incomplete or
        inaccurate results, so review everything before sending it to a client.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="text-lg font-bold text-blue-900">Availability and changes</h2>
      <p>
        The app is provided as-is, and we may update, improve, or discontinue features over time.
        We cannot guarantee uninterrupted availability or specific outcomes from using the service.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="text-lg font-bold text-blue-900">Questions</h2>
      <p>
        If you have questions about these terms, reach out to{' '}
        <a href="mailto:kelvinramsiel@gmail.com" className="font-semibold text-blue-900 underline hover:text-blue-700">
          kelvinramsiel@gmail.com
        </a>
        .
      </p>
    </section>
  </LegalPage>
);

export default Terms;
