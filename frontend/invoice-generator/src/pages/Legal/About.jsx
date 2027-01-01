import LegalPage from './LegalPage';

const About = () => (
  <LegalPage
    title="About AI Invoice App"
    subtitle="A simple tool for creating and managing invoices."
  >
    <section className="space-y-2">
      <h2 className="text-lg font-bold text-blue-900">What we built</h2>
      <p>
        AI Invoice App helps freelancers and small teams put together clean invoices without
        spreadsheet gymnastics. You can save your business details, build invoices with line items
        and tax, track their status, and draft friendly payment reminders.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="text-lg font-bold text-blue-900">Where AI fits in</h2>
      <p>
        Optional AI-assisted tools can turn pasted invoice text into a starting draft or help write
        a reminder message. Every field stays editable, and you always have the final say on what
        gets sent to your clients.
      </p>
    </section>

    <section className="space-y-2">
      <h2 className="text-lg font-bold text-blue-900">Get in touch</h2>
      <p>
        Feedback and questions are welcome at{' '}
        <a href="mailto:kelvinramsiel@gmail.com" className="font-semibold text-blue-900 underline hover:text-blue-700">
          kelvinramsiel@gmail.com
        </a>
        .
      </p>
    </section>
  </LegalPage>
);

export default About;
