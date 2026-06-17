/**
 * Transactional email via Resend — SDK-free over `fetch` (same approach as the
 * Stripe adapter). Every send is GATED on `RESEND_API_KEY`: with no key set the
 * action is a logged no-op, so the reservation flow is fully wired but sends
 * nothing until the owner provisions the key (`npx convex env set RESEND_API_KEY ...`)
 * and a verified sending domain. This mirrors the Stripe webhook's "503 until
 * secret" safety: outward email can never fire by accident.
 *
 * Set `RESEND_FROM` to a verified-domain sender (e.g. "Fulala <rezervace@fulala.cz>").
 */

import { v } from 'convex/values';
import { internalAction } from './_generated/server';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

const reservationKind = v.union(v.literal('confirmation'), v.literal('cancellation'));

/** Minimal, bilingual (CS-first) reservation email. Plain, legible, no tracking. */
function renderReservationEmail(args: {
	kind: 'confirmation' | 'cancellation';
	guestName: string;
	date: string;
	timeSlot: string;
	partySize: number;
}): { subject: string; html: string; text: string } {
	const when = `${args.date} · ${args.timeSlot}`;
	const party = `${args.partySize}`;
	if (args.kind === 'confirmation') {
		const subject = `Rezervace potvrzena — ${when}`;
		const text =
			`Dobrý den ${args.guestName},\n\n` +
			`vaše rezervace je potvrzena.\nDatum a čas: ${when}\nPočet hostů: ${party}\n\n` +
			`Těšíme se na vás. Pokud potřebujete zrušit, dejte nám prosím vědět alespoň 2 hodiny předem.\n\nFULALA\n\n` +
			`— — —\nHi ${args.guestName}, your reservation is confirmed for ${when}, party of ${party}.`;
		const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:480px;margin:0 auto;color:#2C2C2C">
  <h2 style="font-family:'Cormorant Garamond',serif;color:#E83636;margin:0 0 8px">Rezervace potvrzena</h2>
  <p>Dobrý den <strong>${args.guestName}</strong>, vaše rezervace je potvrzena.</p>
  <table style="border-collapse:collapse;margin:16px 0">
    <tr><td style="padding:4px 12px 4px 0;color:#6B6B6B">Datum a čas</td><td style="padding:4px 0"><strong>${when}</strong></td></tr>
    <tr><td style="padding:4px 12px 4px 0;color:#6B6B6B">Počet hostů</td><td style="padding:4px 0"><strong>${party}</strong></td></tr>
  </table>
  <p style="color:#6B6B6B;font-size:14px">Těšíme se na vás. Pokud potřebujete zrušit, dejte nám prosím vědět alespoň 2 hodiny předem.</p>
  <p style="color:#6B6B6B;font-size:13px;border-top:1px solid #E8E8E4;padding-top:12px">Hi ${args.guestName}, your reservation is confirmed for <strong>${when}</strong>, party of ${party}.</p>
  <p style="font-weight:600">FULALA</p>
</div>`;
		return { subject, html, text };
	}
	const subject = `Rezervace zrušena — ${when}`;
	const text =
		`Dobrý den ${args.guestName},\n\nvaše rezervace na ${when} (počet hostů: ${party}) byla zrušena.\n` +
		`Budeme rádi, když si u nás zarezervujete znovu.\n\nFULALA\n\n` +
		`— — —\nHi ${args.guestName}, your reservation for ${when} has been cancelled.`;
	const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:480px;margin:0 auto;color:#2C2C2C">
  <h2 style="font-family:'Cormorant Garamond',serif;color:#2C2C2C;margin:0 0 8px">Rezervace zrušena</h2>
  <p>Dobrý den <strong>${args.guestName}</strong>, vaše rezervace na <strong>${when}</strong> (počet hostů: ${party}) byla zrušena.</p>
  <p style="color:#6B6B6B;font-size:14px">Budeme rádi, když si u nás zarezervujete znovu.</p>
  <p style="color:#6B6B6B;font-size:13px;border-top:1px solid #E8E8E4;padding-top:12px">Hi ${args.guestName}, your reservation for <strong>${when}</strong> has been cancelled.</p>
  <p style="font-weight:600">FULALA</p>
</div>`;
	return { subject, html, text };
}

/** Send a reservation email. No-op (logged) when RESEND_API_KEY is unset. */
export const sendReservationEmail = internalAction({
	args: {
		kind: reservationKind,
		to: v.string(),
		guestName: v.string(),
		date: v.string(),
		timeSlot: v.string(),
		partySize: v.number(),
	},
	handler: async (_ctx, args) => {
		const key = process.env.RESEND_API_KEY;
		if (!key) {
			console.log(`[email] RESEND_API_KEY unset — skipped ${args.kind} email to ${args.to}`);
			return { skipped: true as const };
		}
		const from = process.env.RESEND_FROM ?? 'FULALA <onboarding@resend.dev>';
		const { subject, html, text } = renderReservationEmail(args);

		const res = await fetch(RESEND_ENDPOINT, {
			method: 'POST',
			headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({ from, to: [args.to], subject, html, text }),
		});
		if (!res.ok) {
			const body = await res.text();
			throw new Error(`Resend send failed (${res.status}): ${body}`);
		}
		const data = (await res.json()) as { id?: string };
		return { sent: true as const, id: data.id ?? null };
	},
});
