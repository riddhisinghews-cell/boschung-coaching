# Consultation booking preview

The Home and Contact sections are generated from `components/booking-section.html` by
`node scripts/build-booking.mjs`. Its styles and browser behavior live in
`booking.css` and `booking.js`. The Angebote CTA mirrors the homepage CTA.
Other pages do not include the booking widget.

## Before enabling bookings

1. Confirm the proposed free, 30-minute online consultation and its wording
   with the website owner. Configure the matching event type and availability
   in Cal.com, including the online meeting location.
2. Review the privacy notice, consent wording and provider data processing.
   Check the event type's booking fields and whether optional phone and notes
   are captured as intended.
3. In the Cloudflare Pages environment, set `CAL_EVENT_TYPE_ID` to the numeric
   event type ID, set `CAL_API_KEY` as a secret, and set
   `BOOKING_ENABLED=true`. Leave it unset until approval. Use separate preview
   and production settings as appropriate.
4. Deploy the Pages Functions from the repository's `functions` directory using
   Wrangler or a Git-connected Pages build. Dashboard direct upload of static
   files alone does not deploy these functions. Configure suitable rate limiting
   for the booking endpoint before public launch.
5. Test a real booking and cancellation with the owner in the provider account.
   The server rechecks availability and only confirms when Cal.com returns an
   accepted booking. Pending requests are presented as pending.

Without configuration, visitors can choose a preferred weekday and time for
an email enquiry. These choices do not represent confirmed availability.
The form prepares a message addressed to welcome@boschungcoaching.ch.
The visitor must send it from their email application. No appointment is
created or confirmed by the website itself.

When configured, the calendar displays only provider-supplied availability.

Run server tests with `node --experimental-default-type=module --test tests/booking.test.mjs`.
