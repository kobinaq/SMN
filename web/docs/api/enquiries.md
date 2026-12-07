# Public enquiries

One endpoint accepts every public form, including newsletter signup.

`POST /api/enquiries`

`Content-Type: application/json` (required; any other content type returns `415`)

Unknown JSON fields are ignored.

## Order of checks

1. Rate limit (shared across server instances, keyed on a trusted client address, see "Rate limit" below).
2. Content type must be `application/json`, else `415`.
3. Body must be valid JSON, else `400 invalid_json`.
4. Honeypot (`website`).
5. Cloudflare Turnstile (see below).
6. Field validation.
7. Database write, then the emails and Mailchimp.

Nothing is stored or emailed when an earlier step fails.

## Body

| Field | Required | Limits |
| --- | --- | --- |
| `type` | yes | `programme-social-media-marketing`, `cohort-application`, `one-on-one-training`, `organisational-training`, `partnership`, `contact`, `newsletter` |
| `email` | yes | valid email, max 254 characters. Stored lowercased. |
| `name` | yes, except `newsletter` | max 120. Optional for `newsletter`. |
| `phone` | no | max 40 |
| `organisation` | no | max 160 |
| `message` | yes, except `newsletter` | max 5000. Optional for `newsletter`. |
| `sourcePage` | no | max 300. Example: `/resources` |
| `website` | honeypot | Must be empty or absent. |
| `turnstileToken` | when Turnstile is on | The token from the Cloudflare Turnstile widget. `cf-turnstile-response` is accepted as an alternative field name. Never stored or emailed. |

Blank strings for optional fields are treated as absent.

### Honeypot

The field name is `website`. If it contains anything other than empty text, the response is `200` with `{ "ok": true }`. Nothing is stored, emailed, or sent to Mailchimp.

## Turnstile

The server verifies the token with `https://challenges.cloudflare.com/turnstile/v0/siteverify` (secret, token and the trusted client address as `remoteip`).

- `TURNSTILE_SECRET_KEY` **set** (server env only): every submission needs a valid token. A missing, blank or rejected token returns `400 { "ok": false, "error": "turnstile_failed" }`. If Cloudflare cannot be reached the submission is refused with `503 { "ok": false, "error": "turnstile_unavailable" }`. The token is single use and expires after about five minutes, so the client should reset the widget after every attempt.
- `TURNSTILE_SECRET_KEY` **unset**, in every environment including production: verification is skipped and the server logs one warning per instance (`[turnstile] TURNSTILE_SECRET_KEY is not set; skipping verification.`). The forms keep working. The honeypot and rate limit still apply.

The public site key (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`) is read only by the browser widget, which the frontend renders. The CSP in `next.config.ts` must allow `https://challenges.cloudflare.com` for `script-src`, `frame-src` and `connect-src` before the widget can load.

The honeypot short-circuits before Turnstile: a filled `website` field still returns `200 { "ok": true }` and never calls Cloudflare.

## Responses

Success, new row:

```json
201
{ "ok": true, "id": "42" }
```

Newsletter signup for an email that already has a `newsletter` row. No new row is inserted. Mailchimp is still attempted when it is configured, because that call is idempotent. No second staff email is sent.

```json
200
{ "ok": true }
```

Validation failure. `fieldErrors` maps each field to one or more messages.

```json
400
{ "ok": false, "error": "validation_error", "fieldErrors": { "email": ["Enter a valid email address."] } }
```

Malformed JSON:

```json
400
{ "ok": false, "error": "invalid_json", "fieldErrors": {} }
```

Rate limit. The `Retry-After` header is the wait in seconds. The limit is 8 requests per 15 minutes per client address. See "Rate limit" below.

```json
429
{ "ok": false, "error": "rate_limited" }
```

Wrong content type (for example `text/plain`):

```json
415
{ "ok": false, "error": "unsupported_media_type" }
```

Turnstile failed or unavailable (see "Turnstile"):

```json
400
{ "ok": false, "error": "turnstile_failed" }
```

```json
503
{ "ok": false, "error": "turnstile_unavailable" }
```

Anything else after the body was accepted, including a failed database write:

```json
500
{ "ok": false, "error": "server_error" }
```

A failed notification email or a failed Mailchimp call does not change a successful `201`. The row is already stored.

## Cohort application (`POST /api/forms/cohort-apply`)

The `/apply` form posts here as `application/json` (`JSON.stringify` of the form fields), not as `multipart/form-data`. The same Turnstile contract, honeypot (`website`), trusted client address and shared rate limit apply, in the same order as `/api/enquiries`: rate limit, content type, JSON parse, honeypot, Turnstile, validation, then the database and the emails. A non-JSON content type returns `415`. The token field is `turnstileToken` (or `cf-turnstile-response`); it is never stored or emailed.

This route keeps its existing response shape: `{ "ok": true, "emailed": boolean }` on success, and `{ "error": "<human message>", "code": "<code>" }` for rate limit, content type, invalid JSON and Turnstile failures (`turnstile_failed`, `turnstile_unavailable`). The `/apply` form itself does not yet render a Turnstile widget; that is Frontend work. Until `TURNSTILE_SECRET_KEY` is set, verification is skipped.

## Rate limit

Fixed window, 8 requests per 15 minutes per client address, shared by every server instance through the Postgres table `rate_limit_hits` (`key_hash`, `window_start`, `hits`, `expires_at`; created by migration `20261207_130000_rate_limit_hits`). One atomic upsert counts each request. About 2% of requests also delete expired windows.

- Only a salted SHA-256 of `<form>:<address>` is stored, never the address. The salt is `RATE_LIMIT_SALT`, else `PAYLOAD_SECRET`, else a fixed constant (set one of the first two).
- If the database is not Postgres (local SQLite, CI) or the table is not there yet, the limiter falls back to a per-instance in-memory counter and logs one warning. It fails open on purpose.
- Client address: on Vercel only `x-real-ip` is used (Vercel sets it). A client-supplied `x-forwarded-for` is ignored there, even when `x-real-ip` is missing (the address is then "unknown", which shares one bucket). Off Vercel (local, tests, self-hosting) the first `x-forwarded-for` hop is used, then `x-real-ip`. **Off-platform those headers are only as trustworthy as the proxy in front of the app; it must overwrite them, otherwise a client can pick its own address and dodge the limit.**

## Side effects

Every accepted submission is stored in the Payload `enquiries` collection with `status` `new`.

A notification email is sent with the existing Resend helper. The recipient is `ENQUIRY_NOTIFY_EMAIL`, unless the matching per-type variable is set:

- `ENQUIRY_NOTIFY_EMAIL_PROGRAMME_SOCIAL_MEDIA_MARKETING`
- `ENQUIRY_NOTIFY_EMAIL_COHORT_APPLICATION`
- `ENQUIRY_NOTIFY_EMAIL_ONE_ON_ONE_TRAINING`
- `ENQUIRY_NOTIFY_EMAIL_ORGANISATIONAL_TRAINING`
- `ENQUIRY_NOTIFY_EMAIL_PARTNERSHIP`
- `ENQUIRY_NOTIFY_EMAIL_CONTACT`
- `ENQUIRY_NOTIFY_EMAIL_NEWSLETTER`

All of those are optional. If neither the shared variable nor the type override is set, the enquiry is still stored and the server logs a warning.

### Sender confirmation

Every stored enquiry also sends a plain-text confirmation to the sender's `email`, alongside the notification above. It thanks them by name when one was given and restates what they asked about:

- `programme-social-media-marketing`: the Social Media Marketing cohort
- `cohort-application`: their cohort application
- `one-on-one-training`: One-on-One Training
- `organisational-training`: Specialized Marketing Workshops
- `partnership`: partnering with us
- `contact`: their message

It promises a reply within 48 hours, quotes their message back (each line prefixed with `> `) and signs off with the site name. `newsletter` gets a short "you're subscribed" note with no 48-hour promise.

The quoted message leaves out the leading `Enquiry type: ...` line (and the blank lines after it) that the contact form adds, so it shows only what the sender wrote. If nothing else remains, the quote is omitted. The admin notification and the stored message keep the full text.

The subject is a fixed string and the greeting name is collapsed to a single line. Confirmations carry a `Reply-To` header set to the address the notification goes to for that type (`ENQUIRY_NOTIFY_EMAIL_<TYPE>`, else `ENQUIRY_NOTIFY_EMAIL`), so replies reach the team. With neither set, no `Reply-To` is added. `sendEmail` refuses any `to`, `replyTo` or `subject` that contains a line break.

Confirmations are on by default. Set the matching variable to `false`, `0`, `off` or `no` (case-insensitive) to turn one type off:

- `ENQUIRY_CONFIRM_PROGRAMME_SOCIAL_MEDIA_MARKETING`
- `ENQUIRY_CONFIRM_COHORT_APPLICATION`
- `ENQUIRY_CONFIRM_ONE_ON_ONE_TRAINING`
- `ENQUIRY_CONFIRM_ORGANISATIONAL_TRAINING`
- `ENQUIRY_CONFIRM_PARTNERSHIP`
- `ENQUIRY_CONFIRM_CONTACT`
- `ENQUIRY_CONFIRM_NEWSLETTER`

Confirmations need both `RESEND_API_KEY` and `RESEND_FROM`. If either is missing, nothing is sent and the server logs a warning (id, type and reason only). They are never sent from the fallback onboarding address.

The notification and the confirmation run independently. If either fails, the other still goes out and the `201` stands. Honeypot hits, rate-limited requests, wrong content type, invalid JSON, failed Turnstile checks, validation errors and duplicate newsletter signups send neither email.

`type: "newsletter"` also calls the existing Mailchimp subscribe helper when `MAILCHIMP_API_KEY`, `MAILCHIMP_AUDIENCE_ID`, and `MAILCHIMP_SERVER_PREFIX` are all set. If they are not set, Mailchimp is skipped and the `201` still stands.

Payload's own REST and GraphQL APIs cannot create enquiries. Staff with the content or support role can read and update them at `/staff/enquiries`. Analysts can read them.

## Types and statuses

Stored values are unchanged; labels follow the plan. The legacy British slugs are kept until the spelling task (T3).

| Stored value | Label |
| --- | --- |
| `programme-social-media-marketing` | Course interest |
| `cohort-application` | Cohort application |
| `one-on-one-training` | One-on-One |
| `organisational-training` | Workshop sales |
| `partnership` | Partnership |
| `contact` | Contact |
| `newsletter` | Newsletter |

Statuses: `new`, `contacted`, `qualified`, `converted`, `closed`. `in-progress` is legacy ("In progress (legacy)"): it stays valid for existing rows but is not offered in pickers.

## Staff-only fields

`owner` (user), `notes` (internal text) and `enrollment` (linked enrollment) are set by staff only. The public endpoint builds the stored row from an explicit list of fields and always sets `status` to `new`, so these fields and `status` in a request body are ignored. They are never returned publicly or emailed.

## Example

```json
{
  "type": "one-on-one-training",
  "name": "Ama Mensah",
  "email": "ama@example.com",
  "phone": "+233200000000",
  "message": "I want help with a content calendar.",
  "sourcePage": "/programs/one-on-one-training",
  "website": ""
}
```
