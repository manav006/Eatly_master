import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Bike,
  CalendarClock,
  ChevronDown,
  ClipboardCheck,
  IdCard,
  Smartphone,
  Wallet,
} from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';

const BENEFITS = [
  {
    icon: CalendarClock,
    title: 'Flexible hours',
    text: 'Go online when it suits you. No fixed shifts — deliver around your own schedule.',
  },
  {
    icon: Wallet,
    title: 'Earn on every delivery',
    text: 'You are paid per delivery plus a distance amount, so closer and quicker trips add up.',
  },
  {
    icon: Smartphone,
    title: 'All on your phone',
    text: 'Receive delivery offers, navigate with maps, and confirm handover with a simple OTP code.',
  },
];

const REQUIREMENTS = [
  'You are at least 18 years old',
  'A two-wheeler (or cycle/car) in good condition',
  'A valid driving licence',
  'Government ID proof (Aadhaar or PAN)',
  'A smartphone with mobile data',
];

const STEPS = [
  { title: 'Apply', text: 'Complete the short application with your vehicle details.' },
  { title: 'Verify your documents', text: 'Upload your licence and ID proof for admin approval.' },
  { title: 'Go online', text: 'Toggle online when you are ready to deliver.' },
  { title: 'Deliver and earn', text: 'Accept offers, pick up, deliver, and track earnings.' },
];

const FAQS = [
  {
    q: 'How much can I earn?',
    a: 'Earnings depend on completed deliveries and distance. Your rider earnings page shows today, this week and all-time totals, plus any cash collected to deposit.',
  },
  {
    q: 'When will I be approved?',
    a: 'The Eatly admin reviews your licence and ID documents after you apply. You can track your status in the rider area.',
  },
  {
    q: 'Do I need my own vehicle?',
    a: 'Yes — a bike, scooter, cycle or car in working condition, with a valid driving licence where required.',
  },
  {
    q: 'I already use Eatly as a customer. Do I need a new account?',
    a: 'No. Applying adds the rider capability to your existing account — you keep one login for ordering food and for delivering.',
  },
];

export default function RideLanding() {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="min-h-screen bg-[#F7F7F5]">
      <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-shell items-center justify-between gap-3 px-4">
          <Link to="/" className="flex items-center gap-2" aria-label="Eatly customer site">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-lg font-extrabold text-white">e</span>
            <span className="text-xl font-extrabold tracking-tight text-ink-900">eatly</span>
          </Link>
          <nav className="flex items-center gap-2" aria-label="Ride with Eatly">
            <span className="hidden text-sm font-semibold text-ink-700 md:inline">Ride with Eatly</span>
            <Button to="/login" variant="secondary" size="sm">
              Log in
            </Button>
            <Button to="/ride/register" size="sm">
              Start earning
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-shell px-4">
        <section className="overflow-hidden rounded-b-[28px] bg-gradient-to-br from-ink-900 via-ink-800 to-brand-700 px-6 py-14 text-white sm:mx-0 sm:mt-6 sm:rounded-card sm:px-10">
          <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-white/70">
            <Bike className="h-5 w-5" aria-hidden="true" />
            For delivery partners
          </p>
          <h1 className="mt-2 max-w-2xl text-4xl font-extrabold leading-tight sm:text-5xl">
            Earn money delivering with Eatly. Flexible hours.
          </h1>
          <p className="mt-3 max-w-xl text-base text-white/85">
            Pick up food from local restaurants and deliver it to hungry customers — on your schedule.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button to="/ride/register" size="lg" className="rounded-full">
              Start earning
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Button>
            <Button to="/how-it-works" variant="ghost" size="lg" className="text-white hover:bg-white/15 hover:text-white">
              How Eatly works
            </Button>
          </div>
        </section>

        <section className="mt-10 grid gap-4 sm:grid-cols-3" aria-label="Benefits">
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

        <section className="mt-12" aria-labelledby="ride-steps">
          <h2 id="ride-steps" className="text-2xl font-extrabold text-ink-900">
            How it works
          </h2>
          <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <li key={step.title} className="rounded-card border border-ink-100 bg-white p-5 shadow-card">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-600 font-bold text-white">
                  {index + 1}
                </span>
                <h3 className="mt-3 font-bold text-ink-900">{step.title}</h3>
                <p className="mt-1 text-sm text-ink-500">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-12 grid gap-6 lg:grid-cols-2">
          <div className="rounded-card border border-ink-100 bg-white p-6 shadow-card">
            <h2 className="flex items-center gap-2 text-xl font-bold text-ink-900">
              <IdCard className="h-6 w-6 text-brand-600" aria-hidden="true" />
              What you will need
            </h2>
            <ul className="mt-4 space-y-3">
              {REQUIREMENTS.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-ink-700">
                  <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-green-600" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <Button to="/ride/register" className="mt-6">
              Apply to ride
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>

          <div className="rounded-card border border-ink-100 bg-white p-6 shadow-card">
            <h2 className="flex items-center gap-2 text-xl font-bold text-ink-900">
              <ClipboardCheck className="h-6 w-6 text-brand-600" aria-hidden="true" />
              How earnings work
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-600">
              Each completed delivery earns a base amount plus a per-kilometre amount based on the
              trip distance. Your rider home shows today&apos;s earnings and cash in hand; the
              earnings page breaks everything down by day and delivery. Customers pay cash on
              delivery — you collect it and deposit it with Eatly over time.
            </p>
            <h2 className="mt-6 text-xl font-bold text-ink-900">Questions</h2>
            <div className="mt-3 divide-y divide-ink-100">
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
          <h2 className="text-2xl font-extrabold">Ready when you are</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-white/75">
            Apply in a few minutes with your existing Eatly login.
          </p>
          <Button to="/ride/register" size="lg" className="mt-5 rounded-full">
            Start earning
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Button>
        </section>
      </main>

      <footer className="mt-12 border-t border-ink-100 bg-white px-4 py-8">
        <div className="mx-auto flex w-full max-w-shell flex-wrap items-center justify-between gap-3 text-sm text-ink-500">
          <p className="font-extrabold text-ink-900">eatly <span className="font-normal text-ink-400">ride</span></p>
          <nav className="flex flex-wrap gap-4" aria-label="Ride footer">
            <Link to="/" className="hover:text-brand-600">Customer site</Link>
            <Link to="/partner" className="hover:text-brand-600">Partner with Eatly</Link>
            <Link to="/contact" className="hover:text-brand-600">Contact</Link>
            <Link to="/legal/privacy" className="hover:text-brand-600">Privacy</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
