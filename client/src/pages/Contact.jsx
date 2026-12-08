import { useEffect, useState } from 'react';
import Seo from '../components/Seo.jsx';
import EnquiryForm from '../components/EnquiryForm.jsx';
import { api } from '../lib/api.js';
import { site, isPlaceholder } from '../siteConfig.js';

const FAQ = [
  ['How do I enquire about a property?', 'Open any property and use the “Enquire Now” form, or send a general message from this page. Your enquiry is saved and a member of the team will respond using the contact method you choose.'],
  ['Do I need an account?', 'No. You can enquire without signing in. An account lets you save favourite properties and follow the status of your enquiries.'],
  ['What does “Sample listing” mean?', 'It marks demonstration content used while the website is being set up. Sample listings are not real or available properties.'],
  ['How will my details be used?', 'Only to respond to your enquiry and to run your account. Please read our privacy policy for details.'],
  ['Can I arrange a viewing?', 'Yes — say so in your enquiry message, along with the days and times that suit you.'],
];
const Ph = ({ v }) => <span className={isPlaceholder(v) ? 'placeholder' : ''}>{v}</span>;

export default function Contact() {
  const [opts, setOpts] = useState(null);
  useEffect(() => { api.get('/api/properties?limit=24&sort=newest').then((r) => setOpts(r.items)).catch(() => setOpts([])); }, []);
  return (
    <>
      <Seo title="Contact" description="Contact Nestora to arrange a viewing or ask about a property." />
      <div className="page-head wrap"><p className="eyebrow">Contact</p><h1 className="h1">Let’s talk about your next home</h1></div>
      <div className="wrap contact">
        <div className="contact__info">
          <h2 className="h3">Details</h2>
          <p><strong>Email</strong><br /><Ph v={site.email} /></p>
          <p><strong>Phone</strong><br /><Ph v={site.phone} /></p>
          <p><strong>Office</strong><br />{site.address.map((l, i) => <span className="block" key={i}><Ph v={l} /></span>)}</p>
          <p><strong>Hours</strong><br /><Ph v={site.hours} /></p>
          {site.social.length > 0 && <p><strong>Follow</strong><br />{site.social.map((s) => <a key={s.href} className="link-arrow" href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a>)}</p>}
          <p className="muted small">Details in [square brackets] are placeholders for the site owner to replace (see <code>src/siteConfig.js</code>).</p>
        </div>
        <div className="enq-card"><h2 className="h3">Send an enquiry</h2>{opts === null ? <div className="skeleton" style={{ height: 300 }} /> : <EnquiryForm propertyOptions={opts} />}</div>
      </div>
      <section className="wrap faq" aria-labelledby="faq-t"><h2 id="faq-t" className="h2">Frequently asked questions</h2>
        {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
    </>
  );
}
