# CampusFill — Smart Campus Placement Autofill Extension

> Fill college placement forms & Google Forms in seconds — **100% locally stored on your device**, with optional AI fallback for unique HR/custom questions.

✅ **Pre-built & ready to use (`dist/` included)!** No coding, no Node.js, and **no compilation needed**.

---

## Quick Install Guide (2 Minutes, Zero Compile)

You can download CampusFill in **either of these two easy ways** (both are already compiled and ready):

### Method A — From Green `<> Code` Button *(Easiest if you're on this page)*
1. Click the green **`<> Code`** button at the top of this page → click **Download ZIP**.
2. Go to your **Downloads** folder, **right-click `CampusFill-main.zip`** → click **Extract All... → Extract**.
3. Open Chrome (`chrome://extensions`) or Edge (`edge://extensions`).
4. Turn **ON** **Developer mode**.
5. Click **Load unpacked** → open the extracted `CampusFill-main` folder → **select the `dist` folder** (`CampusFill-main\dist`).
   *(Tip: Check inside `dist` — you will directly see `manifest.json` there!)*

### Method B — From Releases *(Smallest Direct ZIP)*
1. Download **`CampusFill-extension.zip`** from **[Releases](https://github.com/Raj143verma/CampusFill/releases/latest)**.
2. **Right-click** the ZIP → click **Extract All... → Extract**.
3. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge) → turn **ON** **Developer mode**.
4. Click **Load unpacked** → select the extracted **`CampusFill-extension`** folder (containing `manifest.json`).

> **Important:** Do **not** delete the extracted folder after installing, because Chrome/Edge loads the extension from that folder.

---

### Pin CampusFill in Toolbar
- **Google Chrome:** Click the **Puzzle (Extensions) icon** in top-right → click the **Pin** icon next to **CampusFill**.
- **Microsoft Edge:** Click the **Extensions icon** in top-right → click the **Eye / Show in toolbar** icon next to **CampusFill**.

---

### Step 3: Save Your Profile (One-Time Setup)

1. Click the **CampusFill** icon in your toolbar → click **Profile Manager**.
2. Fill in your details section by section:
   - **Personal Details:** Full Name, DOB, Gender, Nationality, Email (Personal + College), Phone, WhatsApp, Aadhaar (optional), LinkedIn/GitHub/Portfolio/LeetCode/HackerRank/CodeChef links.
   - **Addresses:** Current Address & Permanent Address (or tick *"Same as Current Address"*).
   - **Academic Details:** College Name, Institute City / Location, Institute State, University, Degree, Branch, Graduation Year, CGPA, UG / B.Tech Aggregate & Semester %, Active Backlogs, History of Backlogs, Gap Years, 10th, and 12th / Diploma / PG details.
   - **Skills, Projects & Internships:** Technical skills, top projects, internship entries (or fresher toggle).
   - **Family, Languages & Consent:** Father/Mother details, Monthly Family Income, Language Competencies (`Read / Write / Speak / Don't Know`), PAN India relocation, Service Agreement/Bond, Night Shifts, Laptop availability, Passport Yes/No availability, Preferred Locations/Roles, Declaration.
   - **Resume Management:** Upload PDFs for **Resume Without Photo** & **Resume With Photo**, plus Google Drive links if companies ask for URLs.
3. Click **Save Changes**.

---

### Step 4: Autofill Placement Forms Automatically

- **Auto Floating Popup:** Whenever you open a Google Form or campus placement registration portal, a compact **CampusFill card** automatically pops up in the top-right corner of the page.
- Click **`Autofill`** to fill matching text inputs, dropdowns, dates, radio buttons, and checkboxes in one click!
- **Google Forms "Add File":** Google Forms blocks websites from auto-attaching local PDFs automatically — CampusFill will remind you when you need to click *"Add File"* manually.
- **Full Toolbar Popup Anytime:** Press **`Alt + Shift + F`** (or click the CampusFill icon) to open the full view with **Needs Review**, **Quick Copy chips**, and **Undo Autofill**.
- **Safety Guarantee:** CampusFill **never clicks Submit automatically**, ignores Passwords / OTP / CAPTCHA / PAN / Salary fields, and saves everything locally in your browser.

---

### Step 5: Optional — Enable Free AI Fallback (For Unique / Custom Questions)

Want CampusFill to handle tricky dropdown wording or open-ended questions like *"Why should we hire you?"*?

1. Get your own free Google Gemini API key from **[Google AI Studio — API Keys](https://aistudio.google.com/apikey)** (Sign in → **Create API key** → Copy).
2. Open **CampusFill → Profile Manager → Preferences & Backup**.
3. Under **AI Fallback Assistant**:
   - Tick **Enable AI Assistant fallback**.
   - Keep **Google Gemini API** and model `gemini-2.5-flash`.
   - Paste your API key and click **Save & Test AI Connection**.
4. Now you can click **`Ask AI`** on any form (or enable *Auto-run AI right after scanning*).

> **Note:** Each student should create and use their own free API key — never share API keys with others. Sensitive IDs (Aadhaar, PAN, Password, OTP, Passport Number, Salary/CTC) are **never** sent to AI.

---

## Troubleshooting

- **"Manifest file is missing or unreadable":**
  - If you used **Method A (`Code → Download ZIP`)**, remember to select the **`dist`** folder inside `CampusFill-main` (not the outer `CampusFill-main` folder).
  - If you used **Method B (`CampusFill-extension.zip`)**, unzip first and select the folder that directly contains `manifest.json`.
- **0 fields detected on an open tab:** Refresh the form page (`Ctrl + R`) once after installing/reloading the extension.
- **Opening a saved `.html` file from your PC (`file://`):** Go to Extensions → CampusFill **Details** → turn ON **Allow access to file URLs**.
- **Want to disable the automatic corner popup?** Go to **Profile Manager → Preferences & Backup** and uncheck *"Automatically show the floating CampusFill popup card"*.

---

<details>
<summary><strong>For Developers: Rebuild from Source (Optional)</strong></summary>

`dist/` is already pre-built in this repository, so rebuilding is only needed if you modify code under `src/`:

```bash
git clone https://github.com/Raj143verma/CampusFill.git
cd CampusFill
npm install
npm test
npm run build
```

</details>
