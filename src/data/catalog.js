// Velora salon catalogue: services, staff and salon settings.
// Demo business. Prices in LKR, durations in minutes.

export const salon = {
  name: 'Velora',
  tagline: 'Hair, skin, nails and bridal. A unisex salon in Anuradhapura.',
  address: ['No. 00, Demo Road', 'New Town, Anuradhapura'],
  phone: '025 000 0000',
  whatsapp: '070 000 0000',
  email: 'hello@velora.demo',
  hoursLabel: 'Every day · 9.00 am – 10.00 pm',
};

export const settings = {
  open: '09:00',
  close: '22:00',
  slotStep: 15,          // minutes between offered start times
  minNoticeMin: 60,      // can't book a slot starting within the next hour
  maxAdvanceDays: 30,
  cancelNoticeHours: 3,  // customers can cancel/reschedule online up to 3 hours before
  holidays: [],          // 'YYYY-MM-DD'
};

export const categories = [
  { id: 'women', name: 'Hair — women', note: 'Cut & finish' },
  { id: 'men', name: 'Hair — men', note: 'Barbering' },
  { id: 'colour', name: 'Colour & treatments', note: 'Hair' },
  { id: 'skin', name: 'Skin', note: 'Face & body' },
  { id: 'nails', name: 'Nails', note: 'Hands & feet' },
  { id: 'bridal', name: 'Bridal', note: 'Brides & grooms' },
];

// from: true -> price shown as "from"
export const services = [
  { id: 'w-cut', cat: 'women', name: 'Haircut & blow-dry', dur: 60, price: 2500, from: true, desc: 'Consultation, wash, cut and finish' },
  { id: 'w-blow', cat: 'women', name: 'Wash & blow-dry', dur: 45, price: 1800 },
  { id: 'w-fringe', cat: 'women', name: 'Fringe trim', dur: 15, price: 600 },
  { id: 'w-kids', cat: 'women', name: "Kids' cut (under 12)", dur: 30, price: 1000 },

  { id: 'm-cut', cat: 'men', name: "Men's haircut", dur: 40, price: 1200 },
  { id: 'm-fade', cat: 'men', name: 'Skin fade', dur: 45, price: 1500 },
  { id: 'm-beard', cat: 'men', name: 'Beard trim & shape', dur: 20, price: 700 },
  { id: 'm-combo', cat: 'men', name: 'Cut + beard', dur: 60, price: 1800 },
  { id: 'm-shave', cat: 'men', name: 'Hot towel shave', dur: 30, price: 1000 },

  { id: 'c-root', cat: 'colour', name: 'Root touch-up', dur: 90, price: 4500 },
  { id: 'c-global', cat: 'colour', name: 'Global colour', dur: 120, price: 7500, from: true },
  { id: 'c-balayage', cat: 'colour', name: 'Balayage', dur: 180, price: 18000, from: true },
  { id: 'c-keratin', cat: 'colour', name: 'Keratin smoothing', dur: 180, price: 18000, from: true },
  { id: 'c-spa', cat: 'colour', name: 'Hair spa', dur: 60, price: 4000 },

  { id: 's-glow', cat: 'skin', name: 'Signature glow facial', dur: 75, price: 6500 },
  { id: 's-men', cat: 'skin', name: "Men's deep-cleanse facial", dur: 60, price: 4500 },
  { id: 's-clean', cat: 'skin', name: 'Clean-up facial', dur: 45, price: 3500 },
  { id: 's-brow', cat: 'skin', name: 'Eyebrow threading', dur: 10, price: 300 },

  { id: 'n-mani', cat: 'nails', name: 'Classic manicure', dur: 45, price: 2000 },
  { id: 'n-gel', cat: 'nails', name: 'Gel manicure', dur: 60, price: 3500 },
  { id: 'n-pedi', cat: 'nails', name: 'Spa pedicure', dur: 60, price: 3000 },

  { id: 'b-trial', cat: 'bridal', name: 'Bridal trial', dur: 120, price: 8000 },
  { id: 'b-kandyan', cat: 'bridal', name: 'Kandyan bridal dressing', dur: 300, price: 45000, from: true },
  { id: 'b-western', cat: 'bridal', name: 'Western bridal dressing', dur: 240, price: 40000, from: true },
  { id: 'b-groom', cat: 'bridal', name: 'Groom grooming package', dur: 120, price: 8500 },
  { id: 'b-maid', cat: 'bridal', name: 'Bridesmaid dressing', dur: 120, price: 9000 },
];

// Working hours per weekday (0 = Sunday). Each person works a shift inside 9–22.
const shift = (start, end, breakAt) => ({ start, end, breaks: breakAt ? [{ start: breakAt, end: addMin(breakAt, 45) }] : [] });
function addMin(hhmm, m) {
  const [h, mm] = hhmm.split(':').map(Number);
  const t = h * 60 + mm + m;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

export const staff = [
  {
    id: 'nadeesha', name: 'Nadeesha', role: 'Senior stylist · colour', photo: 'hair-07', tone: '#2a78d6',
    cats: ['women', 'colour'],
    week: { 0: shift('09:00', '17:00', '13:00'), 1: shift('09:00', '17:00', '13:00'), 2: shift('09:00', '17:00', '13:00'), 3: null, 4: shift('13:00', '22:00', '17:30'), 5: shift('13:00', '22:00', '17:30'), 6: shift('09:00', '18:00', '13:00') },
  },
  {
    id: 'ravindu', name: 'Ravindu', role: 'Barber · men’s grooming', photo: 'men-01', tone: '#eb6834',
    cats: ['men', 'skin'],
    week: { 0: shift('13:00', '22:00', '17:30'), 1: null, 2: shift('13:00', '22:00', '17:30'), 3: shift('09:00', '18:00', '13:00'), 4: shift('09:00', '18:00', '13:00'), 5: shift('13:00', '22:00', '17:30'), 6: shift('09:00', '22:00', '15:00') },
  },
  {
    id: 'ishara', name: 'Ishara', role: 'Skin & nails', photo: 'nail-01', tone: '#1baf7a',
    cats: ['skin', 'nails'],
    week: { 0: shift('09:00', '18:00', '13:00'), 1: shift('13:00', '22:00', '17:30'), 2: null, 3: shift('13:00', '22:00', '17:30'), 4: shift('09:00', '18:00', '13:00'), 5: shift('09:00', '18:00', '13:00'), 6: shift('13:00', '22:00', '17:30') },
  },
  {
    id: 'kasun', name: 'Kasun', role: 'Stylist · cuts for everyone', photo: 'hair-08', tone: '#eda100',
    cats: ['women', 'men', 'colour'],
    week: { 0: null, 1: shift('09:00', '18:00', '13:00'), 2: shift('09:00', '18:00', '13:00'), 3: shift('13:00', '22:00', '17:30'), 4: shift('13:00', '22:00', '17:30'), 5: shift('09:00', '18:00', '13:00'), 6: shift('13:00', '22:00', '17:30') },
  },
  {
    id: 'dilini', name: 'Dilini', role: 'Bridal dresser · make-up', photo: 'bri-05', tone: '#e87ba4',
    cats: ['bridal', 'skin', 'women'],
    week: { 0: shift('09:00', '18:00', '13:00'), 1: shift('09:00', '18:00', '13:00'), 2: shift('13:00', '22:00', '17:30'), 3: shift('09:00', '18:00', '13:00'), 4: null, 5: shift('13:00', '22:00', '17:30'), 6: shift('09:00', '18:00', '13:00') },
  },
];

export const serviceById = Object.fromEntries(services.map(s => [s.id, s]));
export const staffById = Object.fromEntries(staff.map(s => [s.id, s]));
export const canDo = (staffMember, service) => staffMember.cats.includes(service.cat);
export const fmtLKR = n => n.toLocaleString('en-LK');
