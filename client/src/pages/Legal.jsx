import { Link } from 'react-router-dom';
import Seo from '../components/Seo.jsx';

const Notice = () => <div className="alert alert--note" role="note"><strong>Template — not legal advice.</strong> This page is a starting template. Have it reviewed by a qualified lawyer and replace the bracketed items with your business details before launch.</div>;

export function Privacy() {
  return (<><Seo title="Privacy Policy" description="How Nestora collects and uses personal information." />
    <div className="page-head wrap"><p className="eyebrow">Legal</p><h1 className="h1">Privacy Policy</h1></div>
    <div className="wrap prose prose--article"><Notice />
      <h2 className="h3">Who we are</h2><p>This website is operated by <span className="placeholder">[Legal business name]</span>. Contact: <span className="placeholder">[privacy contact email]</span>.</p>
      <h2 className="h3">What we collect</h2><p>When you send an enquiry we collect your name, email address, phone number, preferred contact method, the property you are interested in and your message. If you create an account we also store your email, name, an encrypted (hashed) password, the properties you save and your enquiry history.</p>
      <h2 className="h3">How we use it</h2><p>To respond to enquiries, to provide your account, to keep the website secure and to prevent spam. We do not sell personal information.</p>
      <h2 className="h3">Cookies</h2><p>We use a strictly necessary cookie to keep you signed in. We do not use advertising cookies in this version of the site.</p>
      <h2 className="h3">Retention and your rights</h2><p><span className="placeholder">[State how long enquiries are kept and how people can request access, correction or deletion under the laws that apply to you.]</span></p>
      <p><Link to="/contact" className="link-arrow">Contact us</Link></p></div></>);
}
export function Terms() {
  return (<><Seo title="Terms of Use" description="Terms of use for the Nestora website." />
    <div className="page-head wrap"><p className="eyebrow">Legal</p><h1 className="h1">Terms of Use</h1></div>
    <div className="wrap prose prose--article"><Notice />
      <h2 className="h3">Use of this website</h2><p>The information on this website is provided for general information. Listings, prices and availability may change and do not form an offer or contract.</p>
      <h2 className="h3">Sample content</h2><p>Items marked “Sample listing” are demonstration content and do not represent real properties.</p>
      <h2 className="h3">Accounts</h2><p>You are responsible for keeping your password confidential and for activity under your account.</p>
      <h2 className="h3">Governing law</h2><p><span className="placeholder">[Insert governing law and jurisdiction.]</span></p></div></>);
}
export function NotFound() {
  return <div className="wrap empty empty--page"><Seo title="Page not found" noindex /><p className="eyebrow">404</p><h1 className="h2">This page could not be found</h1><p>The link may be broken or the page may have moved.</p><Link className="btn btn--dark" to="/">Return home</Link></div>;
}
