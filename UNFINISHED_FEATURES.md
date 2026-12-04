# Unfinished features

Checked against commit `b4bcdeb` on 4 December 2026 by reading the code. All four
planned phases are built. Section 1 was fixed the same day. The other sections
list what is still incomplete, missing or left over.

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

### Moderation

| # | Missing | Priority |
|---|---|---|
| 10 | Admins are **not notified of new reports**. They have to open the moderation page to find them. | High |
| 11 | A **suspended person gets no email or reason** and has no way to appeal or contact anyone. They only learn of it when logging in fails. | High |
| 12 | The **reporter is never told the outcome**. | Medium |
| 13 | A job can only be **hidden from a report about it** (or restored from the hidden list). The job page has no admin button, and admins cannot search or browse members or jobs. | Medium |
| 14 | A **review cannot be reported** directly, only the member who wrote it. | Low |

### Account

| # | Missing | Priority |
|---|---|---|
| 15 | **Delete account** | High |
| 16 | **Change email address** | Medium |
| 17 | **Download my data** | Low |
| 18 | The email verification page has **no way back, skip or sign out**, and its 30 second resend notice does not count down. | Low |

### Messages and notifications

| # | Missing | Priority |
|---|---|---|
| 19 | **Block a member.** Reporting is the only option. | Medium |
| 20 | **Notification settings** and an unsubscribe choice for emails. | Medium |
| 21 | **Reminders**, for example when a job's application deadline passes with no one accepted. | Low |
| 22 | Photos or files in chat, and editing or deleting a message. | Low |

### Long lists with no "load more"

| # | List | Only shows | Priority |
|---|---|---|---|
| 23 | Notifications | latest 20 | Medium |
| 24 | Chat history | latest 200 messages | Low |
| 25 | My applications / saved jobs | 200 / 100 | Low |
| 26 | Reviews on a profile / open jobs on a profile | 100 / 12 | Low |
| 27 | Reports / moderation log | 50 / 50 | Low |
| 28 | Dashboard recent activity and upcoming jobs | 10 each | Low |

### Housekeeping

| # | Missing | Priority |
|---|---|---|
| 29 | Photos uploaded in a form that is then abandoned are **never deleted from Cloudinary**, so they use up the free plan. The daily job does not clean them. | Medium |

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
2. **Make it safe to open to the public:** 30, 15, 10, 11.
3. **The rest**, as users ask for it.
