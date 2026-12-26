export const memberships = [
  { name: 'Free Explorer', monthly: 0, audience: 'Find your next look', benefits: ['Browse, shop and book', '25 favorites', '3 starter designs', 'Receive Client Cards'] },
  { name: 'Pro', monthly: 59, audience: 'Independent professionals', benefits: ['1 professional · 1 location', 'Full Design Studio', 'Client Cards and Nail Blueprints', 'All 8 presentation layouts', 'Pricing, proposals and client tools'] },
  { name: 'Growth', monthly: 129, audience: 'Growing teams', benefits: ['5 users total · 1 location', 'Everything in Pro', 'Team permissions', 'Inventory and reporting', 'Campaigns and follow-ups'] },
  { name: 'Enterprise', monthly: 349, audience: 'Salons and academies', benefits: ['15 users total · 3 locations', 'Everything in Growth', 'Centralized inventory', 'Academy management', 'Executive reporting'] },
];

export const experiences = [
  'Nail Artist / Professional', 'Nail Shop / Salon Owner', 'Press-On Artist / Business',
  'Vendor / Brand', 'Educator / Academy', 'Content Creator', 'Student / Aspiring Professional', 'Client / Nail Lover',
];

export const price = (plan, annual) => plan.monthly * (annual ? 10 : 1);
