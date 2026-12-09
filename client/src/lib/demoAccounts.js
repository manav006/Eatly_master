// Seeded demo accounts - keep in sync with server/src/seed/seed.js DEMO_USERS
// and the RESTAURANTS/RIDERS lists there. Every account is a plain customer;
// owner/rider rows have those capabilities from their seeded documents.
// There is no demo admin. Only shown in development or demo mode.
export const DEMO_ACCOUNTS = [
  { label: 'Customer', name: 'Asha Customer', phone: '+919000000002', email: 'customer@demo.eatly.test', note: 'Browse and order food', persona: 'customer' },
  { label: 'Customer', name: 'Ravi Customer', phone: '+919000000003', email: 'customer2@demo.eatly.test', note: 'Second demo customer' },
  { label: 'Restaurant owner', name: 'Maharaja Owner', phone: '+919000000006', email: 'owner@demo.eatly.test', note: 'Maharaja Thali (veg thali)', persona: 'restaurant-owner' },
  { label: 'Restaurant owner', name: 'Pizza Owner', phone: '+919000000007', email: 'owner2@demo.eatly.test', note: 'Pizza Junction' },
  { label: 'Restaurant owner', name: 'Biryani Owner', phone: '+919000000008', email: 'owner3@demo.eatly.test', note: 'Biryani House (currently closed in seed)' },
  { label: 'Delivery partner', name: 'Sam Rider', phone: '+919000000004', email: 'rider@demo.eatly.test', note: 'Approved rider, starts offline', persona: 'rider' },
  { label: 'Delivery partner', name: 'Neha Rider', phone: '+919000000005', email: 'rider2@demo.eatly.test', note: 'Approved rider, starts offline' },
];
