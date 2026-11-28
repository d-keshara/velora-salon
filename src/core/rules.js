// Appointment status rules and message templates.

import { splitStamp, parseKey, todayKey, nowMin, fmtDate, fmtTime } from './time.js';

export const STATUS = {
  confirmed: 'Confirmed',
  checked_in: 'In the chair',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No-show',
};

function minutesUntil(stampStr) {
  const { key, min } = splitStamp(stampStr);
  const today = todayKey();
  if (key === today) return min - nowMin();
  const days = Math.round((parseKey(key) - parseKey(today)) / 86400000);
  return days * 1440 + min - nowMin();
}

export const startOf = a => a.items[0].start;
export const endOf = a => a.items[a.items.length - 1].end;

/** Which status changes the owner may make right now. */
export function nextActions(a) {
  const untilStart = minutesUntil(startOf(a));
  switch (a.status) {
    case 'confirmed': {
      const acts = [];
      if (untilStart <= 60) acts.push('checked_in');   // can check in from an hour before
      if (untilStart < 0) acts.push('no_show');        // no-show only after the start time
      acts.push('cancelled');
      return acts;
    }
    case 'checked_in': return ['completed'];
    default: return [];
  }
}

export function customerCanChange(a, settings) {
  return a.status === 'confirmed' && minutesUntil(startOf(a)) >= settings.cancelNoticeHours * 60;
}

export const isUpcoming = a => a.status === 'confirmed' && minutesUntil(startOf(a)) > -15;

/** WhatsApp/SMS wording. In the demo these are logged, not sent. */
export function messageFor(type, a, { customer, serviceById, staffById, salon }) {
  const { key, min } = splitStamp(startOf(a));
  const when = `${fmtDate(key)} at ${fmtTime(min)}`;
  const what = a.items.map(i => serviceById[i.serviceId].name).join(' + ');
  const who = [...new Set(a.items.map(i => staffById[i.staffId].name))].join(' & ');
  const first = customer.name.split(' ')[0];
  switch (type) {
    case 'confirm':
      return `Hi ${first}, your Velora appointment is confirmed ✔\n${what} with ${who}\n${when}\nRef ${a.ref}\nNeed to change it? Reply here or visit the booking page.`;
    case 'reminder':
      return `Hi ${first}, a reminder of your appointment tomorrow: ${what}, ${when}. See you at ${salon.address[0]}. Ref ${a.ref}`;
    case 'reschedule':
      return `Hi ${first}, your appointment has moved to ${when} (${what} with ${who}). Ref ${a.ref}`;
    case 'cancel':
      return `Hi ${first}, your appointment on ${when} has been cancelled. We hope to see you soon — book again any time. Ref ${a.ref}`;
    case 'thank_you':
      return `Thank you for visiting Velora today, ${first}. We'd love to hear how it went — reply with a rating from 1 to 5.`;
    default: return '';
  }
}
