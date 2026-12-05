# Unfinished features

Checked against commit `b4bcdeb` on 4 December 2026 by reading the code.
Sections 1 and 2 have been fixed since. The other sections list what is still
incomplete, missing or left over.

**Priority:** High = misleads users or blocks a public launch. Medium = a flow
people will find incomplete. Low = polish.

## 1. Shown in the app, but not fully working (fixed)

| # | Feature | What was done |
|---|---|---|
| 1 | **Verified shield** and "Phone Verified" badge | Removed. |
| 2 | **Payment methods** | "Platform Wallet" removed; jobs that used it say "Digital Wallet". |
| 3 | **"Accepting New Jobs"** switch | Employers see "Not taking new work" on applicants and profiles, the worker is reminded when applying, and nothing is recommended. Applying is still allowed. |
| 4 | **Recommended for You** | With a profile location: jobs within 50 km plus remote ones. Ranked by matching skills, free days, then distance. Jobs already applied to are left out, and jobs without a match show a distance instead of "0% match". |
| 5 | **Upcoming Jobs** | Only accepted, unfinished work, soonest first, with its state. |
| 6 | **Experience level** | "Your Experience" search filter. |
| 7 | **Weekly availability** | Compared with a job's days on the job page, the applicant list, a search filter and recommendations. |
| 8 | **Dashboard greeting** | Follows the visitor's clock. |
| 9 | **Job types** | "Hourly" and "Fixed Price" removed; jobs that used them are "One-time". |

## 2. Flows that stop partway

### Moderation (fixed)

| # | Was missing | What was done |
|---|---|---|
| 10 | Notice of new reports | Every report rings each admin's bell and emails them. |
| 11 | Email, reason and appeal for suspensions | The suspension email gives the reason and a link for one appeal, without signing in. Admins decide on the Appeals tab, and the person is emailed. |
| 12 | Outcome for the reporter | A bell notice says whether action was taken. The moderator's note stays private. |
| 13 | Admin tools beyond reports | Hide and restore on the job page; searchable lists of members and jobs. |
| 14 | Reporting a review | A flag on each readable review, except to its author. |

### Account (fixed)

| # | Was missing | What was done |
|---|---|---|
| 15 | Delete account | On the profile, after the password. Refused while accepted work is unfinished. Personal data and sign-in are removed; shared work, pay, reviews and messages stay under "Deleted member". |
| 16 | Change email address | Password, then a code sent to the new address. The old address gets a notice. |
| 17 | Download my data | One JSON file from the profile, up to 5 times a day. |
| 18 | Ways out of the verification page | "Do this later", "Sign Out", a link to change the address, and a countdown. |

### Messages and notifications (fixed)

| # | Was missing | What was done |
|---|---|---|
| 19 | Blocking a member | From their profile. No messages, contacts, applying or accepting either way; undecided applications close; accepted work keeps its chat until it ends. The blocked person is not told. |
| 20 | Notification settings | Email switches by group on the profile, and an unsubscribe link in each optional email. Reviews are now emailed too. |
| 21 | Reminders | Deadline passed with nobody accepted, work starting tomorrow, ended work not marked done, reviews closing in 3 days. The daily job runs at 11:00 UTC and sends at most 50 a day. |
| 22 | Photos in chat, editing and deleting | One private photo per message. Text can be edited for 15 minutes and messages deleted while the chat is open; moderators still see originals of reported conversations. |

### Long lists (fixed)

| # | List | Now shows at first, with more on request |
|---|---|---|
| 23 | Notifications | 20 |
| 24 | Chat history | latest 50, then earlier ones |
| 25 | My applications (counted per tab) / saved jobs | 20 / 20 |
| 26 | Reviews on a profile / open jobs on a profile | 10 / 20. Star totals count every review. |
| 27 | Reports, appeals and moderation log | 20 each |
| 28 | Dashboard recent activity and upcoming jobs | 5 each |

### Housekeeping (fixed)

| # | Was missing | What was done |
|---|---|---|
| 29 | Cleanup of abandoned uploads | Every upload is recorded, and the daily job deletes those that nothing uses after a day, retrying failures. Files abandoned before this stay in Cloudinary. |

## 3. Needed before a public launch

| # | Missing | Priority |
|---|---|---|
| 30 | **Terms of service and privacy policy** pages, and agreeing to them at sign-up. The site stores addresses, phone numbers and chats. | High |
| 31 | A **help or contact page** and a footer. | Medium |
| 32 | **Search engine basics:** every page has the same title, and there is no sitemap, `robots.txt` or social preview image. | Medium |
| 33 | **README** is still the default Next.js text, and there is no `.env.example` listing the required settings. | Medium |

## 4. Left over in the code

| # | Item |
|---|---|
| 34 | Unused database columns: `job.image`, `job_application.started_at`, `payment_confirmed`, `completion_files` (proof-of-work uploads were never built), `user.rating` (ratings are calculated from reviews) and `user.phone_number_verified` (nothing ever sets it to true). |
| 35 | The application status `"in progress"` is never saved; it is worked out from the job dates. |
| 36 | `src/modules/job/hooks/use-job-hook.ts` writes the cover letter to the browser console after applying. |
| 37 | The job permissions in `src/lib/permission.ts` are never checked; access is enforced in the server procedures instead. |
| 38 | "Read more..." on a job shows even for short descriptions, and there is no way to collapse it again. |
| 39 | After an account is deleted, notifications other people already received, and the moderation log, can still contain the old name. |

## 5. Left out on purpose

Not unfinished work. Listed so they are not mistaken for it.

- Phone number verification by SMS (decided against).
- Payments through the site: workers are paid directly and mark payment as received.
- Languages other than English and currencies other than USD.
- Instant chat: messages are checked for every few seconds.
- Emails for new chat messages.
- Comparing hours: availability is by weekday only.

## 6. To do outside the code

- Apply the **Next.js security release of 15 December 2026** once it is out.
- Confirm on the live site that all database migrations ran, your account is an
  admin, and the daily job succeeds. This check could not see production.
- Test real emails (verification, password reset, notifications). Automated tests
  never send any.
- Before charging users: Vercel's Hobby plan is non-commercial, Geoapify's free
  plan limits commercial use, and Gmail caps how many emails can be sent a day.

## Suggested order

1. **A quick privacy fix:** 36.
2. **Make it safe to open to the public:** 30.
3. **The rest**, as users ask for it.
