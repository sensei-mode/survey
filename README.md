# The Conversation Check-in

An anonymous, one-question-at-a-time survey on everyday communication challenges, plus an analytics dashboard.

- `index.html`: the survey (static, hosted on GitHub Pages)
- `dashboard.html`: analytics (needs your private dashboard key)
- `backend/Code.gs`: Google Apps Script that stores responses in a Google Sheet
- `questions.js`: question options and labels, shared by the survey and the dashboard
- `config.js`: the backend URL

## Connect the backend (about 5 minutes, one time)

1. Create a new Google Sheet, for example "Check-in responses".
2. In the sheet, open **Extensions → Apps Script**. Delete the starter code and paste in everything from `backend/Code.gs`. Save.
3. Pick **setup** in the function dropdown and click **Run**. Approve the permissions prompt; it asks for access to this one spreadsheet.
   Open **Execution log** and copy the line `Dashboard key (keep it private): …`.
4. Click **Deploy → New deployment**, then the gear icon → **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**

   Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).
5. Put that URL in `config.js` as `endpoint`, then commit and push.

Every response then appears as a row in the `responses` tab. The sheet has one column per question and an `answers_json` column.

> If you edit `Code.gs` later, use **Deploy → Manage deployments → Edit → New version**. That keeps the same URL.

## How the data works

- Each respondent gets a random ID in their browser. No name, email or IP is stored.
- Progress is saved as `partial` while someone answers, so you can see where people drop off. It becomes `complete` when they submit.
- If someone reloads or comes back later, they pick up where they left off.
- Frequency and impact are asked for each of the person's top 3 challenges. They're stored as `freq_<challenge>` and `impact_<challenge>`, e.g. `freq_salary`, `impact_dating`, so the sheet gets one column per challenge.
- The written questions can be answered by voice in browsers that support speech-to-text (Chrome, Edge, Safari). The browser turns speech into text; only the text is saved, never audio. Chrome does the transcription on Google's servers.
- Branching: picking "None of these" skips the deep-dive questions. Picking "haven't tried anything" skips the effectiveness and improvement questions. Q10 only shows to people who say they improved.

## Dashboard

Open `/dashboard.html` and enter your dashboard key. It shows completion, drop-off, challenge frequency, weighted top-3 priorities, a challenge × age/gender/occupation heatmap and a searchable list of open-text answers. You can filter everything and export to CSV or JSON.
