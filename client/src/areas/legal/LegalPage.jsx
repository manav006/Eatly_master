import { Link } from 'react-router-dom';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '../../lib/constants.js';

const DRAFT = 'DRAFT - to be reviewed by a lawyer before launch.';

const PAGES = {
  privacy: {
    title: 'Privacy Policy',
    intro:
      'Eatly collects only what is needed to deliver food and run the marketplace. This draft explains what we store and why.',
    sections: [
      ['What we collect', 'Phone number (login), name and optional email, delivery addresses and map location, order history, reviews, device push tokens, and for restaurants and riders the KYC documents and bank details needed for payouts.'],
      ['How we use it', 'To verify your phone, show nearby restaurants, deliver orders, send order updates, handle support, prevent fraud and meet Indian tax and FSSAI record-keeping rules.'],
      ['Who can see it', 'Restaurants see only the delivery details needed for an order. Riders see the pickup and drop address. KYC documents and bank accounts are visible only to Eatly admins, never to other users.'],
      ['Payments', 'Eatly is cash on delivery only right now. We do not store card or UPI credentials.'],
      ['How long we keep it', 'OTP codes are deleted after minutes, notifications after 30 days, and order and tax records are kept as long as Indian law requires. KYC data is kept while a partner account is active and for the legal retention period after it closes.'],
      ['Your choices', 'You can request account deletion from your profile. We will confirm by phone and keep only records the law requires.'],
      ['Contact', `Questions: ${SUPPORT_EMAIL} or ${SUPPORT_PHONE}.`],
    ],
  },
  terms: {
    title: 'Terms of Use',
    intro: 'These draft terms cover using the Eatly website and app.',
    sections: [
      ['Accounts', 'You must use your own mobile number. You are responsible for activity on your account. One person may hold a customer, restaurant or rider account as described by Eatly.'],
      ['Orders', 'An order is a request to a restaurant. The restaurant may accept or reject it. Prices, fees and taxes are always calculated by Eatly and shown before you place the order.'],
      ['Cash on delivery', 'You agree to pay the displayed amount to the delivery partner when the food arrives.'],
      ['Restaurant and rider partners', 'Partners must keep licences valid (FSSAI for restaurants), provide accurate information and follow hygiene and road-safety rules.'],
      ['Acceptable use', 'No fake orders, abuse of riders or restaurant staff, spam reviews, scraping, or attempts to break the service.'],
      ['Reviews', 'Reviews must describe your real experience. Eatly may hide reviews that are abusive or fake, and the restaurant may reply publicly.'],
      ['Changes and liability', 'Eatly may change these terms and the service. Nothing here limits rights that Indian consumer law gives you.'],
      ['Contact', `Questions: ${SUPPORT_EMAIL} or ${SUPPORT_PHONE}.`],
    ],
  },
  refunds: {
    title: 'Cancellation and Refund Policy',
    intro: 'Eatly is cash on delivery only, so there is no online refund. Cancellation is free before the restaurant accepts.',
    sections: [
      ['Cancel before acceptance', 'You can cancel from the order page while the order still says "Placed". No money has changed hands.'],
      ['After acceptance', 'The restaurant has started cooking. Contact support - if an order is cancelled by Eatly or the restaurant, you never pay for it.'],
      ['Wrong or missing food', 'Pay only for what you received where possible, and report the issue from the order page or to support. Eatly may add a credit note or coupon after review.'],
      ['Cash payments', 'Because you pay cash to the rider, refunds of cash are handled as a manual adjustment (coupon or credited amount) agreed with support.'],
      ['Contact', `Support: ${SUPPORT_EMAIL} or ${SUPPORT_PHONE}.`],
    ],
  },
  contact: {
    title: 'Contact & Support',
    intro: 'We are a small team and answer as fast as we can.',
    sections: [
      ['Customer support', `Email ${SUPPORT_EMAIL} or call ${SUPPORT_PHONE}. Include your order number if you have one.`],
      ['Restaurant partners', `Email ${SUPPORT_EMAIL} with your restaurant name and registered phone.`],
      ['Delivery partners', `Email ${SUPPORT_EMAIL} with your rider phone number.`],
      ['Account and data', `Ask for account deletion by email from your registered number, or use the button in your profile.`],
    ],
  },
  how: {
    title: 'How Eatly works',
    intro: 'Eatly connects you with nearby restaurants and delivery partners.',
    sections: [
      ['1. Choose where you are', 'Set your delivery location with GPS or by searching an address. Only restaurants that deliver to that area are shown.'],
      ['2. Pick your food', 'Browse nearby restaurants, read reviews, open a dish to choose size and add-ons, then add it to your cart.'],
      ['3. Checkout', 'Choose a saved address, apply a coupon if you have one, and check the full bill. Prices are calculated by Eatly, not by the app.'],
      ['4. Pay cash on delivery', 'The restaurant accepts and prepares your food. A delivery partner picks it up and you pay the amount shown when it arrives.'],
      ['5. Track and rate', 'Follow the status and the rider on the map. After delivery, rate the food and the delivery so other customers can decide.'],
    ],
  },
};

export default function LegalPage({ kind }) {
  const page = PAGES[kind] || PAGES.privacy;
  return (
    <div className="px-4 py-5">
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
        {DRAFT}
      </div>
      <h1 className="mt-4 text-2xl font-extrabold">{page.title}</h1>
      <p className="mt-1 text-sm text-gray-600">{page.intro}</p>
      <div className="mt-5 space-y-4">
        {page.sections.map(([heading, body]) => (
          <section key={heading}>
            <h2 className="text-sm font-bold text-gray-900">{heading}</h2>
            <p className="mt-0.5 text-sm leading-relaxed text-gray-600">{body}</p>
          </section>
        ))}
      </div>
      <p className="mt-6 text-xs text-gray-400">
        Last updated 7 December 2026. See also{' '}
        <Link to="/legal/terms" className="underline">Terms</Link>,{' '}
        <Link to="/legal/privacy" className="underline">Privacy</Link> and{' '}
        <Link to="/legal/refunds" className="underline">Refunds</Link>.
      </p>
    </div>
  );
}
