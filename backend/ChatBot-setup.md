# Alice and the solution catalogue

Alice uses Gemini to answer the actual question, discuss a problem and help
prepare an opportunity. Verified catalogue entries support solution recommendations.
She no longer chooses a stock answer from a keyword rule. Managers
now maintain the catalogue through **Solution Catalogue** in the website;
ordinary catalogue work no longer needs browser Console commands.

If the website already works on your computer, start with **Maintaining the
catalogue** below. You do not need to create another API key or verify the same
unchanged entries every time you restart.

## Updating an existing local setup

After pulling the latest code or applying the update, keep your existing `.env`
and database. Stop the backend with Ctrl+C, then run from the repository root:

```bash
cd backend
npm run db:migrate
npm start
```

In a second Terminal, from the repository root:

```bash
cd frontend
npm run dev
```

Open the Local address printed by Vite. Run `npm ci` in each folder on a fresh
checkout or when its dependencies change. This Alice update adds no dependencies,
new required settings or migrations. Optional request diagnostics are described
below. The migration command also picks up earlier changes you have not applied. It skips files already recorded.
Do not recreate/reseed an existing database to update Alice.

For a first-time setup, follow [README.md](README.md) for PostgreSQL, database
URLs and application accounts. `npm run auth:configure` creates local account
settings; seed accounts as described there. Existing accounts keep their current
passwords. Do not repeat password setup during normal restarts.

## Gemini configuration

All external AI features use the same backend Gemini configuration: Alice's
catalogue checker, benefit suggestions and opportunity benefit reviews. Alice now
uses Gemini for ordinary website questions too. Website help does not need a
verified catalogue entry, but it does need a working private Gemini configuration.
If a call fails, the chat clearly identifies the fallback; it does not pretend
that a local paragraph was an AI answer. Opening/submitting the real form remains available.

For the agreed **private developer experiment with billing disabled**:

1. Open [Google AI Studio API keys](https://aistudio.google.com/api-keys).
2. Use your own Google account and select a project marked Free tier without an
   active linked billing account. Check the [Projects page](https://aistudio.google.com/projects).
3. Create a key and put it only in your private `backend/.env`:

   ```dotenv
   GEMINI_API_KEY=replace_with_your_private_key
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```

4. Keep your database URLs, session secret and demo-password lines. Restart the
   backend after changing `.env`. Do not put a key in the frontend, catalogue,
   GitHub or Teams.

This build accepts gemini-3.5-flash-lite and gemini-3.1-flash-lite; it does not
silently switch models. We kept the existing model settings. Check availability
and quota in your own account. Google's pricing lists a free tier for these
models, but a key belonging to a paid project can incur charges. The app cannot
inspect the project's billing state. Do not add payment details or upgrade to
work around a quota error for this experiment.

Google's [terms](https://ai.google.dev/gemini-api/terms) require Paid Services
when making an API client available to UK users. This remains the private
experiment agreed by the team, not a free shared-site deployment configuration.
The provider adapter remains disabled in production mode. No billing settings
are changed by this update. See [pricing](https://ai.google.dev/gemini-api/docs/pricing)
for Google's current terms of the free tier.

No OpenAI key is needed. Retired OPENAI_API_KEY/OPENAI_MODEL lines are no longer
read. Each teammate uses their own private setup; a ChatGPT subscription does
not configure the application API.

## Check whether Gemini actually answered

After restarting the backend, ask **what can staff do** in Alice. The reply
should explain staff permissions rather than list Alice's capabilities. Under
a successfully validated AI reply, the site now displays **Gemini**.

- **Gemini:** this request received a usable provider reply and passed catalogue
  rechecks. It is not a promise that every later request will work.
- **Fallback · not configured:** no provider request was made; the backend did
  not find a usable key. Check the private .env and restart the correct backend.
- **Fallback · quota reached / timed out / provider error:** a provider request
  was attempted but could not produce a usable reply.
- **Fallback · answer could not be validated:** Google returned something that
  failed the reply checks; it is not displayed as a Gemini answer.
- **Fallback · catalogue changed:** generation completed but catalogue content
  changed before the response. The generated answer was withheld. Send again.
- **Connection error:** the browser did not get a usable application response.
  Check the backend/frontend connection; this does not prove Google was contacted.

For a direct check from Terminal, run inside backend/:

```bash
npm run alice:check
```

It reads the existing private .env and makes **one real Gemini request** asking
what staff can do. It needs no database, session or verified entry. Success
prints `Gemini returned a validated answer.` followed by the generated response.
Failure prints a safe category and whether a provider request was attempted;
it does not print the key or raw provider error. This consumes one request from
your project's quota and respects the same allowed-model/production restrictions.
It does not enable billing or switch providers. You run it yourself; automated
checks below use simulated transport and do not prove your live key works.

If Terminal succeeds but the website fails, confirm that the website is pointing
at the backend you restarted. Check Vite's API target and close an old duplicate
backend process if it is serving the previous code. A reply without the new
source information may mean the old backend/frontend is still running.

Optional safe backend logs can be enabled in your private .env:

```dotenv
ALICE_DIAGNOSTICS=true
```

Restart the backend. Each check logs a request ID, response source, safe outcome,
attempt flag and elapsed time. No questions, replies, user IDs, catalogue content,
keys or cookies are logged. Hover the source label or inspect the response's
requestId to correlate a request. You can turn logging off again; it is not
required for the source labels or normal use. Never paste your whole .env.

## Maintaining the catalogue

Sign in as `manager@lsbu.ac.uk` using **your locally configured application
password**, then open **Solution Catalogue** in the sidebar (`/catalogue`).
The other demo accounts are staff@lsbu.ac.uk, staff2@lsbu.ac.uk and
engineer@lsbu.ac.uk. They cannot manage the catalogue. These identifiers are
coursework accounts, not university mailboxes; university passwords do not apply.

### Find an entry

Use the search box and the **All**, **Verified**, **Draft** and **Archived** tabs.
The six imported examples start as drafts. Their presence does not mean their
capabilities have been checked. Use **Edit** beside the entry you want to change.
If the catalogue grows beyond the loaded page, search to narrow it.

### Add a solution

Select **Add a solution**, then enter:

| Field | What to enter |
| --- | --- |
| Name | The service's recognisable name |
| Who can see it | Everyone for all signed-in application roles; Managers only for restricted manager information |
| Description | Confirmed capabilities, intended users and important limitations |
| Keywords | Useful terms people may use for the problem; select Add or press Enter/comma |
| Link | A checked HTTPS address, if available |
| How to reach it | Clear access instructions; required when no link is supplied |
| Active | Leave on for an available draft/published entry; turn off to archive |
| Verified | Tick only after checking the description and access route |
| How you checked it | The source and what you checked; required when Verified is ticked |

Use **Save solution**. A draft is saved but cannot be recommended. Refresh the
page to confirm it remains. Avoid duplicates: edit an existing imported entry
rather than adding another record for the same service.

### Verify, edit or archive

- **Verify:** check the source, describe the check in How you checked it, tick
  Verified, keep Active on and save. The server records the manager and date.
- **Edit:** open Edit and save the corrected fields. If the capabilities/access
  route need checking again, untick Verified and save while you review them.
  The screen does not automatically uncheck an already selected Verified box.
- **Archive:** open Edit, turn off Active and save. The record stays in Archived
  and is excluded from new recommendations. A request already in progress also
  rechecks changed/withdrawn entries before returning a recommendation.
- **Restore for review:** enable Active, leave Verified off and save. Check and
  verify the content before publishing it again.

Describe what a service actually does, not everything related to its topic.
For example, a page sharing course materials is not necessarily an automatic
ID-card attendance scanner. Good descriptions and realistic keywords improve
matching; keywords do not teach the model a capability the service lacks.
Only verify an example such as Moodle after checking its actual source and
relevant access instructions. Do not tick every example merely to populate chat.

The researcher supplies checked content; the manager enters and publishes it.
Staff simply use the recommendations or submit anyway. Staff do not need to
learn catalogue administration or handle an API key.

## What Alice now does

| Message | Expected behaviour |
| --- | --- |
| Are you a chatbot? | Introduces herself and explains her scope directly |
| Can you submit an opportunity instead of me? | Explains that you review/submit it yourself and offers the real form |
| Help me describe my problem | Gives practical guidance for the title, problem and proposed improvement |
| What should I write there? after submission help | Uses the earlier user question to understand the follow-up |
| How do I track my request? | Explains the correct screens for the signed-in role |
| How do I manage the catalogue? | Managers get the screen instructions; other roles get the access explanation |
| Is Gemini working? | The question itself requests a generated reply; the server source label shows whether that round trip succeeded |
| What can staff do? | Answers about staff permissions, using the authenticated role and public role definitions |
| A process problem | Searches verified accessible entries, then checks their suitability with Gemini |
| That does not cover the approval step | Sends the correction to the checker so the conversation can continue |
| Actually I need something different | Gives the new problem priority over earlier search keywords |

Every ordinary conversational turn is sent to Gemini when configuration,
access and limits permit it: greetings, identity questions, website help,
role questions, drafting and catalogue checks. There is no keyword-to-answer
routing or replacement by a ready-made paragraph. The model receives reviewed
website facts, the server-authenticated role and bounded conversation context.
Its message is displayed after response validation. The topic tag is only
for grounding and relevant form actions, not a stored answer to paste.

Alice can help draft a title, problem and proposed improvement from what you
tell her. Draft text remains in the conversation: it is not automatically copied
into the form, saved or submitted. Review it and enter the details yourself.
Generated replies can still be wrong; review the answer and actual website
records rather than treating chat as proof of a completed action.

For solution checks, Gemini receives a bounded set of up to eight accessible
verified candidates and can select up to three or ask a relevant follow-up.
Links and access instructions come from current database records. A reply with
unknown candidate IDs is rejected rather than partly displayed. If any prompt
candidate changes while generation is running, the entire answer is withheld
so generated prose cannot expose withdrawn information. Unverified,
archived and unauthorised entries cannot become recommendations. No match means
nothing suitable was found in the checked set, not that no solution exists
anywhere at LSBU. There is no external web search.

Alice cannot submit forms, edit records, approve requests, reset passwords or
look up the private status of a particular request. She explains how to do the
permitted action on the website. The last eight bounded chat messages provide
context; this is not unlimited memory or a stored conversation history.
Recommendations can still be imperfect, so test realistic cases and review the
suggested service before relying on it.

## Where the main workflows are

| Task | Current route through the website |
| --- | --- |
| Submit an opportunity | Submit Opportunity > Alice or Submit anyway > complete the form > Submit Opportunity |
| Track your own submission | My Opportunities > select the request; staff use Completed in the sidebar for completed work |
| Assess or decide | Manager: All Opportunities > request > reviewed assessment/decision controls |
| Start delivery | Manager: open an approved opportunity > Move to Project Delivery |
| Update delivery | Project Delivery > assigned/permitted project > Save Progress |
| Find completed projects | Manager/engineer: History; completed projects leave the active delivery board |
| Read opportunity history | Manager: open the opportunity's chronological activity history |
| Notifications | Top-bar bell; select the linked opportunity; Dismiss marks it read |
| Maintain solutions | Manager: Solution Catalogue > Add a solution or Edit |
| Benefits | The live Benefits Reporting page shows a summary. The Record Benefit form is currently hidden; the recording API and US11 reporting API exist, but their frontend controls still need integration. |

Opportunity review and project delivery have separate statuses. Approval does
not mean a project is already In Progress. AI benefit suggestions/reviews are
drafts for human checking; they are not confirmed measured savings. Their
existing provider calls share Gemini quota with catalogue checks, and saved
reviews are not automatically regenerated by this update.

## Test the updated flow

1. Sign in as manager and save a genuinely checked, active, verified entry with
   Everyone visibility. Refresh the catalogue to confirm the saved state.
2. Sign in as staff, open Submit Opportunity and try the example help questions
   above. With a working key, help should be generated even with no verified entries;
   check the Gemini source label and the content of the answer.
3. Describe a problem covered by your verified entry. Check the recommendation's
   reason, link and access instructions against the catalogue.
4. Explain a missing requirement. Alice should continue checking/clarifying rather
   than automatically ending the chat. Change the topic and check it follows.
5. Select Open opportunity form or Submit anyway. Complete the required fields,
   submit, keep the reference and check My Opportunities after refreshing.
6. Try a no-match case. Submission must remain available.
7. In your private setup, temporarily remove the key and restart the backend.
   Ask what staff can do. Expect Fallback · not configured, not a successful
   template answer. Opening/submitting the real form must still work.
   Restore the key, restart and check the next reply shows Gemini.
8. Restart while a reply is pending. Its late result should not reappear.
9. As staff/engineer, opening /catalogue must not reveal management records.

Use synthetic coursework examples. Do not share keys, cookies, tokens or real
personal/confidential data while testing. No local key was needed for the
simulated automated checks described below.

## What is saved and what teammates need

Catalogue entries, verification and submitted opportunities are stored in
PostgreSQL. Restarts do not remove them. The app keeps chat messages only in
page state: Restart/refresh clears them. Do not assume this means Google retains
nothing; provider handling follows Google's terms.

Git transfers code and migrations, not your private .env, passwords, API key or
local database edits. Each teammate sets up their own database and key if they
want private Gemini experiments. Each local manager enters/verifies the agreed
catalogue content. Pulling code does not copy entries you verified on another
laptop. Do not share .env to make setups match.

Google receives eligible candidate names, descriptions, keywords, bounded
conversation context and reviewed website facts for the signed-in role. These
are used for generated answers, including ordinary help questions. Access links, private verification
metadata and API credentials are excluded from prompts. Benefit AI features
send the selected opportunity/context as documented in the README. All ordinary chat replies now use the provider; only
labelled failure/status fallbacks and the initial welcome are local. This uses
more Google requests than the earlier local FAQ flow, so quota still matters.

## If something goes wrong

The chat distinguishes a service failure from no matching catalogue entry and
keeps the last question ready to resend. There are no automatic paid fallbacks
or provider retries. Submit anyway stays available.

| Result | Next step |
| --- | --- |
| Gemini source label | A validated provider answer for this request; check its content, not just the label |
| Fallback source label | Use the category to diagnose configuration, quota, timeout or validation; no pretend AI answer |
| No available verified entries | Ask the manager to check publication/visibility, or submit anyway |
| No suitable match | Explain what is missing or continue to the form |
| Chat limit / HTTP 429 | Wait a few minutes; this app allows 20 chat requests per account per five minutes per API process |
| HTTP 503 | Check the private key, allowed model, production setting and Google quota; do not enable billing to bypass a limit |
| HTTP 502 | The provider request failed, timed out or returned an unusable reply; resend later or submit anyway |
| HTTP 401/403 | Sign in again or refresh to restore the session; management needs a manager account |
| HTTP 400 | Check the submitted message/fields; each message is limited to 800 characters |
| No HTTP response | Check PostgreSQL, backend and frontend are running, and Vite's API target |

For a developer report, use Network > the request ending in solutions/check.
Share its HTTP status, responseSource, ai, requestId and a synthetic test question.
Avoid sharing private catalogue text or conversation data. Never share request
headers, cookies or .env. A generic screenshot is not enough to identify
Google quota versus a timeout. The provider timeout is 20 seconds and one
attempt is made; detailed provider errors/keys are not forwarded to the browser.

## Developer handoff

The full contract is [OpenAPI](../docs/api/openapi.yaml). Paths start /api/v1.
Use the existing session API helper; writes need its CSRF token.

| Endpoint | Purpose |
| --- | --- |
| GET /solutions | Published accessible catalogue search |
| GET /solutions/catalogue | Manager search including draft/archived states |
| POST /solutions/catalogue | Manager creation |
| PUT /solutions/catalogue/{id} | Full editable replacement, verification or archive |
| POST /solutions/check | Generated grounded conversation, catalogue checks or clarification |

The manager screen already uses the catalogue API. PUT is a full replacement;
do not send a partial body from another client. Check requests use text and up
to eight previousMessages with role user/assistant. Replies retain decision,
question, matches, message and canSubmit=true; help replies include helpTopic.
The server adds responseSource, requestId and ai (attempted/status/elapsedMs).
The model cannot set those diagnostics. Submit-related help shows Open opportunity
form. No migration or frontend environment variable is needed. Model replies
are capped at 800 characters, follow-up questions/reasons at 240; the Alice
provider output cap is 2,048 tokens. Benefit suggestions remain at 1,024 and
benefit reviews at 4,096. The shared timeout remains 20 seconds with no auto-retry.

To add a service, update and verify the catalogue through the manager screen.
There is no retraining step. To add website knowledge, update applicationKnowledge
in [src/solutions/help.js](src/solutions/help.js), align the facts with the actual
screen and add tests. These are grounding notes, not replies. The model writes
a contextual answer. Backend permissions continue to enforce all actual reads
and writes; Alice has no private-record lookup or mutation tools. Prompts ask
for grounded answers, but model prose is not a formal proof of factual correctness.

With PostgreSQL running and TEST_DATABASE_URL set, run from the root:

```bash
npm --prefix backend test
npm --prefix frontend test
npm --prefix frontend run build
```

The updated code passes 154 backend tests, 12 frontend tests and the frontend
build. These include role enforcement, context/search switching, rejected
recommendations, null-safe reporting regressions and provider-failure paths.
Browser checks covered the three reported questions (identity, Gemini status
and staff permissions) through the actual adapter, empty-catalogue help, draft
wording, catalogue publication, correction/follow-up, source labels, missing-key
recovery, quota fallback, real submission, restart cancellation, access checks
and a 390-pixel mobile viewport. Google HTTP transport was simulated; no real
key or Google quota was used. These checks do not establish the quality or
availability of every live Gemini response. Record private live-provider tests
separately.

Google references checked on 29 November 2026:
[API keys](https://ai.google.dev/gemini-api/docs/api-key),
[pricing](https://ai.google.dev/gemini-api/docs/pricing),
[structured outputs](https://ai.google.dev/gemini-api/docs/structured-output),
[terms](https://ai.google.dev/gemini-api/terms).
