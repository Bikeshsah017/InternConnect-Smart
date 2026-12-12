# InternConnect Smart

**Intelligent Internship Registration and Interactive Management Portal**

Bikesh Sah · Cognifyz IT Solutions Pvt. Ltd. · Full Stack Development Internship · Level 2  
**Task 4 — Complex Form Validation and Dynamic DOM Manipulation**

InternConnect Smart guides a fictional applicant from choosing an internship domain to receiving a registration receipt. It extends the Task 3 Express and EJS application in a separate workspace. The learning objective is to make form state, validation decisions and navigation visible through ordinary JavaScript and the DOM.

## Run locally

Use Node.js 22.13 or newer and npm. From the folder containing `server.js`, run:

```sh
npm ci
npm start
```

Open **http://127.0.0.1:3000**. The app binds to the loopback interface. Bootstrap, Bootstrap Icons, styles and scripts are served locally. The dashboard starts empty. Submit fictional profiles to populate it. Stop the process with Ctrl+C. Restarting it clears every registration.

## Official requirements

| Task 4 requirement | Implementation | Try it |
| --- | --- | --- |
| Enhance form validation, including password strength | Shared field rules, independent Express validation, domain and course dependencies, duplicate email check, segmented meter and confirmation | Pick a degree, switch semesters, then compare a short fictional password with one that meets all six checklist items. |
| Update the DOM dynamically | Wizard navigation, removable skills, preview, character counter, progress, review and dashboard charts | Switch from Full Stack Development to Cloud Computing and watch the applicable fields and skills change. |
| Implement client-side routing | Server-rendered EJS views, delegated navigation, History API and per-page initialization | Navigate from Registration to Dashboard and back. The document stays loaded and the tab can restore the fictional draft. |

## Registration workflow

1. **Personal information.** Enter a fictional full name, display name and email. A phone number is optional.
2. **Education.** Choose a college, course, academic year, semester and graduation year. Enter a specialization for courses that require one.
3. **Internship preferences.** Select a domain, experience, schedule, work mode and skills. Answer the domain-specific questions and write a motivation statement. GitHub and portfolio URLs are optional.
4. **Validation and review.** Use a made-up demonstration password, confirm it, and inspect the checklist. Review the earlier sections, edit a section if needed, acknowledge the fictional-data terms, and submit.

**Next step** validates the current section. **Previous step** returns to an earlier section with its values intact. The live preview uses the preferred display name, education and internship preferences. The completion percentage counts valid, applicable required fields, including those on later steps. Optional fields can still block submission if their supplied values are invalid.

With scripts disabled, EJS renders one continuous form. Domain labels, semester guidance and a per-domain skill list help the applicant choose applicable fields. Express validates the complete submission and returns field errors with the safe values filled in.

## Architecture and folder structure

The stack comprises HTML5, CSS3, Bootstrap 5, Bootstrap Icons, vanilla JavaScript modules, the DOM and History APIs, Node.js, Express, EJS and npm. The server owns the records. The browser owns the current interaction.

```text
server.js                       Express setup, local assets, error handling and startup
routes/registrationRoutes.js    Page routes and HTML form endpoint
controllers/                    Registration, receipt and dashboard handlers
utils/catalog.js                Internship domain catalogue
utils/validators.js             Form schema, normalization, allowlists and safe output
storage/registrationStore.js    In-process records, IDs, timestamps and duplicate check
views/                          EJS pages, receipt and error views
views/partials/                 Navbar, shared shell, registration fields and footer
public/js/rules.mjs             Pure shared field, skill and password rules
public/js/registration.js       Wizard, feedback, skills, preview and in-tab draft
public/js/router.js             History entries, page loading and scroll restoration
public/js/dashboard.js          Local filtering, ordering, charts and pagination
public/js/theme.js, main.js     Theme startup, page initialization and disposal
public/css/                     Task 3 visual system, responsive rules and wizard styles
tests/                          Fictional fixture, Node tests and Chromium browser checks
```

### Validation and submission

- Full names accept Unicode letters, combining marks, spaces, apostrophes and hyphens, with a length of 2–100. Emails are trimmed and checked for format. Duplicate email comparison ignores case. Optional phones allow 7–15 digits with common separators.
- Course determines the maximum semester. Diploma and Other skip specialization. Graduation years range from the year the server starts through eight years later. Course, year, domain, experience, duration and work mode use configured choices.
- Full Stack, AI, Cloud and UI/UX show different follow-up fields. Skills must be distinct and available for the selected domain. Weekly hours must be whole numbers from 1 through 40. Trimmed motivation must contain 20–500 characters. URLs require an HTTP or HTTPS scheme and a host.
- The educational password requires 12–128 characters, uppercase and lowercase letters, a digit and a special character. The rule rejects several common words and obvious repeating patterns. Confirmation must match exactly. The Weak, Fair, Good and Strong labels summarize the checklist. This meter cannot guarantee password security.
- Express accepts URL-encoded form submissions, limits body size and parameter count, checks field types and rejects unexpected keys. Only validated non-password fields reach the store. Invalid submissions render a 400 response. A duplicate returns 409. A successful POST redirects with 303 to a UUID receipt. Missing receipts and unknown paths return 404.

### How to explain the JavaScript

**Follow one field from input to receipt.** A course or domain change triggers a delegated form listener. In `mountWizard()`, `conditional()` updates applicable controls and clears irrelevant values. `refresh()` calls `fieldError()` for each applicable field, updates errors, recalculates the completion percentage and renders the preview. Selecting a skill changes a native checkbox. The resulting tag is a button with a keyboard-accessible removal action.

**Trace a password separately.** `passwordChecks()` returns one Boolean per requirement. The wizard uses those Booleans to update the four segments and checklist. On POST, `validateRegistration()` independently reads the raw fields, checks them, and returns an allowlisted values object. Both password fields are excluded from that object and removed from the request body after validation. Passwords never enter the preview, review, receipt, persisted theme setting or dashboard.

**Inspect a DOM update.** `details()` creates definition-list terms and values with `document.createElement()`, assigns applicant text with `textContent`, and replaces the old children with `replaceChildren()`. The password visibility control changes the input type and `aria-pressed`. The progress indicator updates both visual width and a native progress value.

**Follow a route change.** The first request to each URL returns a complete EJS page. A delegated click listener recognizes supported same-origin links. It fetches HTML, extracts the new main region and navbar, updates the title, calls `history.pushState()` and mounts the page handlers. `replaceState()` initializes the first entry. `popstate` handles Back and Forward. An AbortController releases page listeners on disposal. Ordinary form POSTs, external links, downloads and unsupported destinations retain browser behavior.

| URL | Behavior |
| --- | --- |
| `/` | Home, domains, FAQ and expandable registration form |
| `/registration` | Wizard; `/register` remains available, including domain preselection |
| `/dashboard` | Session dashboard; `/registrations` remains available |
| `/features`, `/about` | Feature guide and project information |
| `POST /submit` | Validate the submitted HTML form |
| `/success/:id` | Server-rendered receipt for an existing UUID |

### Dashboard and temporary state

The server renders the registration rows once per page visit. The browser reads their displayed fields and ISO timestamps. Search by name or public ID, filter by domain, experience and status, sort by date or name in either direction, then choose the page size. Overall totals, latest registration and the overall domain chart describe the server session. The filtered area recalculates matching records, represented domains, most-selected domains including ties, and domain and experience distributions across **all matches before pagination**. Every accepted profile currently has Registered status.

The store uses a UUID for receipt lookup and a separate readable ID for the table. The dashboard leaves out email, phone, links, motivation and receipt UUIDs. Use fictional data throughout. Keep the dashboard on localhost. It has no account system or access controls for a shared deployment.

The form uses a native leave confirmation and registers a browser unload warning while dirty. Confirmed in-app navigation retains a non-password draft in JavaScript memory. Reset clears the draft. Reloading the document or closing the tab loses it. The only localStorage entry the app writes is the light/dark theme preference.

## Testing

```sh
npm test
npm run test:browser
```

The browser harness launches an isolated local server and a disposable headless Chrome profile. Its default executable is the standard Windows Chrome installation. To select another Chromium executable, set `CHROME_PATH` to its full path before running the browser command.

| Verification | Actual result |
| --- | --- |
| Task 4 Node suite | 46 passed, 0 failed. Includes field rules, conditional validation, malformed input, duplicate handling, password exclusion, escaped output, direct routes, receipts and storage reset on process restart. |
| Task 4 headless Chrome suite | Passed. Covers four-step registration, step blocking, review edits, preview, skill search/removal, counters, password visibility and checklist, theme persistence, same-document routing, draft warning, Back/Forward, dashboard controls, no-script submission and browser error checks. |
| Responsive and keyboard checks | Passed automated overflow checks at nine widths from 320 to 1920 px, skip-link and skill-control focus checks, and reduced-motion checks. |
| Previous tasks | Task 2 and Task 3 original Node suites each passed 35 checks. The original Task 3 Chrome suite passed. Task 1 has no automated test script. The Task 4 suite exercises its HTML form and submission flow. |
| Manual verification | Screen-reader announcements, native refresh/close confirmation in a normal browser window, and visual appearance on physical devices. |

For a repeatable demo, use `tests/fixture.js` as a fictional field guide. Change the fictional email for each additional record. Test processes do not populate the interactive server.

## Two-minute demonstration script

| Time | Screen and narration |
| --- | --- |
| 0:00–0:15 | Open Home. “I upgraded my Task 3 portal using Express, EJS and vanilla JavaScript. All applicants here are fictional, and restarting the server clears the records.” |
| 0:15–0:35 | Start registration. Press Next with an empty name. Complete the first two steps. “The wizard validates each step. The course controls the semester choices and specialization requirement.” |
| 0:35–0:55 | Pick Cloud, then switch to Frontend. Search for a skill, add it, remove it and choose again. “The form clears irrelevant answers. This preview and completion bar reflect the fields that apply now.” |
| 0:55–1:15 | Enter a short made-up password, then a qualifying fictional one. Show the meter, confirmation, review and edit control. “Each checklist item maps to a rule. The server checks those rules again and discards both password fields.” |
| 1:15–1:35 | Accept the terms, submit and open Dashboard. “The redirect leads to a receipt. The dashboard reads server-rendered rows and performs search, filtering and sorting in the browser.” |
| 1:35–2:00 | With two fictional records prepared, select one row per page, sort by name, then filter by domain. Visit Features and press Back. “Filtered charts count all matching rows. The History API changes views and preserves normal browser navigation.” |

## Customize and extend

Start with a single change you can trace. To add a skill, edit the domain list in `public/js/rules.mjs`, then test the checkbox choices and submit the form. To change graduation bounds, edit the option generator in `utils/validators.js`. To restyle the wizard, use the existing tokens in `public/css/style.css` and the component rules in `workspace.css`. Update the relevant test whenever a rule changes.

Learning outcomes include separating transient UI state from server records, writing cross-field rules, using safe DOM updates, preserving progressive enhancement, and testing browser history alongside direct page requests. Potential future improvements include additional course-specific term calendars and usability testing with assistive technology.

## Screenshots

Placeholders for screenshots captured from your local fictional session:

- Registration wizard with domain-specific questions and live preview
- Review step showing the strength checklist with the demonstration password masked
- Dashboard with two fictional records and a domain filter
- Mobile layout in dark mode

## GitHub and ZIP submission

From this **Task 4 folder**, create a new empty repository on GitHub and use its repository URL below. Review the staged file list before committing.

```sh
git init
git add .
git status --short
git commit -m "Complete InternConnect Smart Task 4"
git branch -M main
git remote add origin YOUR_REPOSITORY_URL
git push -u origin main
```

The included `.gitignore` excludes dependencies, logs and local environment settings. To prepare a source ZIP after committing:

```sh
git archive --format=zip --prefix=InternConnect-Smart/ --output=../InternConnect-Smart-Task4.zip HEAD
```

Extract the archive into a fresh directory, enter the extracted project, run `npm ci`, `npm test` and `npm start`, and open the local registration page. The lockfile pins dependencies for the recipient. Session records live only in memory and are absent from the archive.

**Author:** Bikesh Sah
