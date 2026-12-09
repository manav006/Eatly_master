import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  BarChart3,
  ChevronDown,
  ClipboardCheck,
  FileText,
  MenuSquare,
  ShoppingBag,
  TrendingUp,
  Truck,
} from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';

const BENEFITS = [
  {
    icon: TrendingUp,
    title: 'Reach more hungry customers',
    text: 'Get discovered by customers searching near you, without building your own delivery fleet or app.',
  },
  {
    icon: Truck,
    title: 'Delivery handled for you',
    text: 'Eatly riders pick up from your counter and deliver to the customer — you focus on the food.',
  },
  {
    icon: BarChart3,
    title: 'A dashboard that runs the day',
    text: 'Live orders, menu management, opening hours and customer reviews in one simple partner area.',
  },
  {
    icon: Banknote,
    title: 'Transparent payouts',
    text: 'Track what you earn order by order. Settlements are generated for delivered orders.',
  },
];

const STEPS = [
  { icon: ClipboardCheck, title: 'Register', text: 'Tell us about your restaurant, location and cuisines.' },
  { icon: BadgeCheck, title: 'Get verified', text: 'Our admin reviews your documents (FSSAI and more) and approves you.' },
  { icon: MenuSquare, title: 'Add your menu', text: 'Create categories, dishes, prices and photos in minutes.' },
  { icon: ShoppingBag, title: 'Start receiving orders', text: 'Open your restaurant and accept live orders as they arrive.' },
];

const DOCUMENTS = [
  'FSSAI licence (required)',
  'GST certificate (if applicable)',
  'PAN card',
  'Bank details for payouts',
  'Your menu with prices',
];

const FAQS = [
  {
    q: 'How long does approval take?',
    a: 'After you register and upload your documents, the Eatly admin reviews your application. You can track the status (Submitted, Under review, Approved) right here in the partner area.',
  },
  {
    q: 'What do I need to get started?',
    a: 'A valid FSSAI licence, basic restaurant details, your menu and bank details for payouts. GST and PAN documents are requested where applicable.',
  },
  {
    q: 'How do orders work?',
    a: 'When a customer orders, you see it instantly on your Live Orders board with an alert sound. Accept (with prep time), prepare, and mark ready — a rider collects it from your counter.',
  },
  {
    q: 'How and when do I get paid?',
    a: 'Customers pay cash on delivery. Eatly generates payout statements for delivered orders; the admin settles them to your bank account.',
  },
];

export default function PartnerLanding() {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="min-h-screen bg-[#F7F7F5]">
      <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-shell items-center justify-between gap-3 px-4">
          <Link to="/" className="flex items-center gap-2" aria-label="Eatly customer site">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-lg font-extrabold text-white">e</span>
            <span className="text-xl font-extrabold tracking-tight text-ink-900">eatly</span>
          </Link>
          <nav className="flex items-center gap-2" aria-label="Partner">
            <span className="hidden text-sm font-semibold text-ink-700 md:inline">Partner with Eatly</span>
            <Button to="/login" variant="secondary" size="sm">
              Log in
            </Button>
            <Button to="/partner/register" size="sm">
              Register your restaurant
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-shell px-4">
        <section className="overflow-hidden rounded-b-[28px] bg-gradient-to-br from-brand-600 via-brand-500 to-brand-400 px-6 py-14 text-white sm:rounded-card sm:mx-0 sm:mt-6 sm:px-10">
          <p className="text-sm font-semibold uppercase tracking-wide text-white/80">For restaurants</p>
          <h1 className="mt-2 max-w-2xl text-4xl font-extrabold leading-tight sm:text-5xl">
            Grow your restaurant with Eatly
          </h1>
          <p className="mt-3 max-w-xl text-base text-white/90">
            Join local customers already ordering near you. Register in minutes, get verified, and
            start receiving orders — delivery handled by Eatly riders.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button to="/partner/register" size="lg" variant="secondary" className="rounded-full">
              Register your restaurant
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Button>
            <Button to="/how-it-works" variant="ghost" size="lg" className="text-white hover:bg-white/15 hover:text-white">
              See how Eatly works
            </Button>
          </div>
        </section>

        <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Benefits">
          {BENEFITS.map((benefit) => (
            <Card key={benefit.title} className="p-5">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <benefit.icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="mt-3 font-bold text-ink-900">{benefit.title}</h2>
              <p className="mt-1 text-sm text-ink-500">{benefit.text}</p>
            </Card>
          ))}
        </section>

        <section className="mt-12" aria-labelledby="partner-steps">
          <h2 id="partner-steps" className="text-2xl font-extrabold text-ink-900">
            How it works
          </h2>
          <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <li key={step.title} className="relative rounded-card border border-ink-100 bg-white p-5 shadow-card">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-600 font-bold text-white">
                  {index + 1}
                </span>
                <h3 className="mt-3 font-bold text-ink-900">{step.title}</h3>
                <p className="mt-1 text-sm text-ink-500">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-12 grid gap-6 lg:grid-cols-2" aria-labelledby="partner-documents">
          <div className="rounded-card border border-ink-100 bg-white p-6 shadow-card">
            <h2 id="partner-documents" className="flex items-center gap-2 text-xl font-bold text-ink-900">
              <FileText className="h-6 w-6 text-brand-600" aria-hidden="true" />
              Documents you will need
            </h2>
            <ul className="mt-4 space-y-3">
              {DOCUMENTS.map((doc) => (
                <li key={doc} className="flex items-start gap-2.5 text-sm text-ink-700">
                  <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-green-600" aria-hidden="true" />
                  {doc}
                </li>
              ))}
            </ul>
            <Button to="/partner/register" className="mt-6">
              Start your registration
            </Button>
          </div>

          <div className="rounded-card border border-ink-100 bg-white p-6 shadow-card">
            <h2 className="text-xl font-bold text-ink-900">Frequently asked questions</h2>
            <div className="mt-4 divide-y divide-ink-100">
              {FAQS.map((faq, index) => (
                <div key={faq.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === index ? -1 : index)}
                    aria-expanded={openFaq === index}
                    className="flex min-h-12 w-full items-center justify-between gap-3 py-3 text-left text-sm font-semibold text-ink-900"
                  >
                    {faq.q}
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-ink-400 transition ${openFaq === index ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  {openFaq === index && <p className="pb-4 text-sm text-ink-500">{faq.a}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-12 rounded-card bg-ink-900 px-6 py-10 text-center text-white sm:px-10">
          <h2 className="text-2xl font-extrabold">Ready to serve more customers?</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-white/75">
            Register today, add your menu, and open when you are approved.
          </p>
          <Button to="/partner/register" size="lg" className="mt-5 rounded-full">
            Register your restaurant
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Button>
        </section>
      </main>

      <footer className="mt-12 border-t border-ink-100 bg-white px-4 py-8">
        <div className="mx-auto flex w-full max-w-shell flex-wrap items-center justify-between gap-3 text-sm text-ink-500">
          <p className="font-extrabold text-ink-900">eatly <span className="font-normal text-ink-400">for partners</span></p>
          <nav className="flex flex-wrap gap-4" aria-label="Partner footer">
            <Link to="/" className="hover:text-brand-600">Customer site</Link>
            <Link to="/ride" className="hover:text-brand-600">Ride with Eatly</Link>
            <Link to="/contact" className="hover:text-brand-600">Contact</Link>
            <Link to="/legal/terms" className="hover:text-brand-600">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
