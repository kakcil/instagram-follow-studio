<p align="center">
  <img src="docs/assets/banner.svg" alt="Follow Studio — a Chrome and Brave extension for reviewing your Instagram following. No coding or Monkey extension required." width="100%">
</p>

<p align="center">
  <strong>Download it. Add it to your browser. Open Instagram.</strong><br>
  No terminal, coding, paid account, or Chrome Web Store installation needed.
</p>

<p align="center">
  <a href="https://github.com/kakcil/instagram-follow-studio/releases/latest/download/follow-studio-chrome.zip"><strong>⬇ Download Follow Studio for Chrome / Brave</strong></a>
  &nbsp; · &nbsp;
  <a href="#install-follow-studio">Installation guide</a>
  &nbsp; · &nbsp;
  <a href="#need-help">Need help?</a>
</p>

Follow Studio **v4.6.1** includes a follow queue, an archive-based unfollow list, relationship history, and a tool to unsend your messages in one Instagram conversation.

**For desktop Chrome and Brave.** The extension follows Instagram’s Turkish or English interface language. You do not need Violentmonkey for the browser extension.

> [!IMPORTANT]
> The **unfollow list** describes the data in your Instagram ZIP, not a live check of who follows you now. An incomplete or outdated export can produce incorrect candidates. Download **all-time** data and review the list.

## Tools

| Tab in the app | Use it to | Start here |
| --- | --- | --- |
| **Toplu takip** | Build and run a follow queue | [Follow queue](#build-a-follow-queue) |
| **Takipten çık** | Review an Instagram export and unfollow selected candidates | [Unfollow list](#open-your-list-and-review-it) |
| **Takipleşme** | Compare dated snapshots of followers and following | [Relationship history](#track-follower-and-mutual-follow-changes) |
| **Mesajlar** | Unsend messages you sent in one conversation | [Unsend messages](#unsend-messages-in-one-conversation) |

The panel opens on **Toplu takip**. Switching tabs shows only the selected tool. List transfer, timing, history, and logs sit in expandable sections.

## Install Follow Studio

![Illustrated installation: extract the extension ZIP, open the browser extensions page, turn on Developer mode, click Load unpacked, and select the follow-studio folder containing manifest.json.](docs/assets/install-guide.svg)

### 1. Download and unzip

Click **[Download Follow Studio](https://github.com/kakcil/instagram-follow-studio/releases/latest/download/follow-studio-chrome.zip)** above. The file is named **follow-studio-chrome.zip**.

- **Windows:** right-click the ZIP → **Extract All** → **Extract**.
- **Mac:** double-click the ZIP.

You should now have a folder named **follow-studio**. Move it somewhere you will keep it, such as Documents. Your browser loads the extension from this folder, so keep it there after installation.

### 2. Open the extensions page

Copy the address for your browser into the address bar at the **top of your browser window**, then press Enter. Do not type it into a Google search box.

| Your browser | Copy this address |
| --- | --- |
| Chrome | `chrome://extensions` |
| Brave | `brave://extensions` |

### 3. Turn on Developer mode

Switch **Developer mode** on near the top-right corner. This reveals the button used to install a downloaded extension. You do not need to write or edit any code.

### 4. Click Load unpacked and choose the folder

Click **Load unpacked**, then select the extracted **follow-studio** folder.

**Choose the folder containing `manifest.json`. Do not select the ZIP file or open individual code files.** This is the folder's contents:

```text
📁 follow-studio           ← select this folder
   ├── manifest.json
   ├── background.js
   ├── bridge.js
   ├── likes.js
   ├── likes-page.js
   ├── dm-queue.js
   ├── dm-content.js
   ├── dm-background-page.js
   ├── i18n.js
   ├── follow-queue.js
   ├── follow-content.js
   ├── relationships.js
   ├── relationships-content.js
   └── content.js
```

A **Follow Studio** card should appear on the extensions page. Make sure its on/off switch is on. These are the same local installation steps described in [Google's extension guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).

### 5. Open Instagram

Open **[www.instagram.com](https://www.instagram.com/)** and sign in normally. If Instagram was already open, **reload the page**.

Click the **four-square Follow Studio tools icon** in the bottom-right corner. The panel stays closed until you open it; click the icon again or use **×** to close it. A nearby person-plus icon adds the currently opened profile to the follow queue without opening the panel. You can also open the panel from the browser's extensions menu while Instagram is open.

> [!TIP]
> Already using the old Violentmonkey version? Turn that script **off** first. Its saved lists and protected accounts do not move into the standalone extension automatically. Import your ZIP again and protect the accounts you want to keep before starting.

## Get your Instagram data

Installing the extension and importing your Instagram data are separate steps.

| Download | What it is | What to do with it |
| --- | --- | --- |
| **Follow Studio ZIP** | The public extension downloaded from this page | **Unzip it** and install its folder in your browser |
| **Instagram data ZIP** | Your personal followers and following export from Instagram | **Keep it zipped** and choose it inside Follow Studio |

To request the second file:

1. Open **Instagram settings**, then **Accounts Center**.
2. Find the option to **download or export your information** and select your Instagram account. Meta manages these downloads through Accounts Center; menu wording can vary. [Meta's explanation](https://about.fb.com/news/2023/10/manage-your-information-across-apps/)
3. Select the information for **Followers and following**. Include both lists.
4. Set the **date range to All time** and the **format to JSON**.
5. Request the download. When Instagram makes it available, save its ZIP to your computer.

| Setting | Choose |
| --- | --- |
| Information | **Followers and following** |
| Date range | **All time** |
| File format | **JSON** |

Keep the Instagram ZIP private. You do not need to send it to us or upload it to GitHub.

## Build a follow queue

<p align="center">
  <img src="docs/assets/panel-follow.png" alt="Follow Studio v4.2.2: Toplu takip tab with an empty queue, Start and Stop, expanded list transfer controls, timing and follow history." width="540">
</p>

1. Open a profile on Instagram and use the **person-plus icon** beside the panel launcher to add it to the queue. This does not start following immediately.
2. Or open **Toplu takip → Liste ekle ve taşı**, paste one username per line, and click **Listeyi kuyruğa ekle**. Duplicates and names already recorded in follow history are skipped; profiles awaiting review stay in their separate unverified list.
3. Expand **Zamanlama** to choose the interval range in **minutes**, group size, extra group rest, and session limit. Defaults are **5–5 minutes**, **5 profiles per group**, a **30-minute group rest**, and **10 profiles per session**. These settings do not guarantee freedom from Instagram restrictions.
4. Click **Başlat**. The queue uses inactive worker tabs and verifies the profile state after reloading before recording a follow or request. The machine is kept awake while this queue runs.
5. Use **Durdur** to stop. Reaching the session limit keeps the remaining queue and requires a manual restart. Account changes or logout stop processing; resume with the original Instagram account.

**Kalanları kopyala** pauses the queue and copies its remaining usernames. On another computer, sign in to the same Instagram account, paste them into the list field (or use **Panodan yapıştır**), then add them to the queue. If clipboard access fails, select and copy / paste the text manually. This transfers the remaining list, not saved history or settings.

**Takip geçmişi** lists confirmed outcomes. Missing or unavailable profiles can be skipped while the queue continues; **Doğrulanamayan profiller** retains their details for review and manual requeue. Verification failures and Instagram restrictions stop the queue. **Hata günlüğü** retains failure details; requeueing does not erase previous attempts.

## Open your list and review it

<p align="center">
  <img src="docs/assets/panel.png" alt="Follow Studio v4.2.2: Takipten çık tab with archive picker, counts, protected and unavailable sections, sorting, and Start and Stop in the footer." width="540">
</p>

<p align="center"><em>Current extension UI rendered locally with mocked browser APIs, no imported data, and no real account names. All three panel images use this same setup.</em></p>

1. Select the **Takipten çık** tab, then click **Instagram ZIP dosyanı seç** — this means **Choose your Instagram ZIP**.
2. Select the **personal ZIP downloaded from Instagram**, not the extension ZIP.
3. Wait for the list to appear. These are accounts listed under **following** but missing from **followers** in that export.
4. Use **Hide** on any account you want to keep following. It moves into the protected section.
5. Review the remaining profiles. Profile photos appear as Instagram loads them during ordinary browsing.

### What the buttons mean

| Label in the app | Meaning | What it does |
| --- | --- | --- |
| **Takip bırak** | Unfollow list | Accounts eligible for the main queue |
| **Herkes** | Everyone | Every account you follow in the ZIP, including people who follow you back; protected accounts are left out |
| **Korunanlar** | Protected | Accounts you marked with Hide or added by hand; excluded from every unfollow run |
| **Korumaya ekle** | Add protection | In Korunanlar, type one or more usernames or profile links to protect them, even accounts not in the ZIP |
| **Dondurulmuş hesaplar** | Unavailable accounts | Profiles the extension could not process; can be retried separately |
| **Hide** | Protect this account | Keeps the account out of the unfollow queue, including after later imports |
| **×** beside an account | Remove from this list | Removes the entry; does **not** unfollow the account |
| **ASC · Eski → yeni** | Oldest first | Sorts by the date you followed the account |
| **DESC · Yeni → eski** | Newest first | Reverses that order |
| **Başlat** | Start | Processes the selected section's eligible accounts |
| **Durdur** | Stop | Stops subsequent actions; cannot undo an action already sent |

**Unavailable does not always mean deactivated.** A slow page, changed button, or loading problem can also place an account in that section. Select that tab and click Start to retry only its eligible accounts.

## Start the unfollow queue

Select **Başlat** to process candidates from the imported ZIP for the signed-in account. Protected accounts and followers listed in that ZIP are skipped.

### Unfollow everyone except protected accounts

1. Open **Korunanlar** and add the accounts you want to keep in the **Korumaya ekle** box. Separate several names with spaces, commas, or new lines.
2. Open **Herkes** and check the list. Use **Hide** on any remaining account you want to keep.
3. Click **Herkesi takipten çık** and confirm. The dialog shows how many accounts will be unfollowed and how many protected accounts will be skipped.

This mode uses only the ZIP's following list, so it also unfollows people who follow you back. Every account is checked against the protected list right before it is processed. Accounts you protect during a run are skipped when their turn comes. Unfollows already sent cannot be undone.

Your list is saved on this computer. You can reopen the panel later without choosing the same ZIP again. **Importing a new ZIP replaces the main list and the last run's results; protected and unavailable accounts are kept.**

## Track follower and mutual-follow changes

Open **Takipleşme** and upload an all-time Instagram JSON ZIP containing both complete lists. Enter your Instagram username and the archive's preparation date, confirm it belongs to your account, then click **Arşivi kaydet ve karşılaştır**. Later archives must have a newer date. This import is separate from the unfollow list.

The first archive establishes a baseline. After the next upload, **Takipçi listenden çıkanlar** (lost followers) shows who appeared in the earlier follower list and is missing from the later one, including accounts that disappeared from your following list too. The summary shows both follower totals, the net change, and separate counts of losses and gains. Choose **Karşılaştırılan arşivler** (archives compared) to see an earlier pair of consecutive archives. **Tüm değişiklikler** (all changes) and **Biten takipleşmeler** (ended mutual follows) show the other changes in the selected period.

Dates describe the interval **between two snapshots**, not the exact time or reason a relationship changed. Blocking, account closure, and incomplete source data can affect what appears in a list.

## Remove likes before unfollowing

To unfollow specific accounts without a ZIP, open **Takipten çık → Elle kullanıcı listesi gir**, enter the usernames and press **Başlat**. Without a ZIP the extension cannot tell who follows you, so every unprotected name you enter is unfollowed.

By default, the unfollow list first removes your likes from the account's grid posts and highlight stories, then unfollows. It reads the whole profile through the same requests Instagram's page makes, so hundreds of stories take seconds. Clear the checkbox under the wait time to only unfollow. Likes are removed first because a private profile cannot be read after unfollowing.

If the likes cannot be read or a removal is not confirmed, the account is skipped, its follow status is left as it is, and it stays in the list. Public accounts you already unfollowed are cleaned too; private ones cannot be read. If Instagram restricts the action, the whole run stops. Likes on comments, on active stories outside highlights, and on reels hidden from the grid are not removed.

### Remove likes without unfollowing

Open a profile and press **Tüm beğenilerimi kaldır** (Remove all likes) under the follow button, then press again to confirm. It covers the same posts and highlight stories and never changes the follow status. You can browse Instagram or switch tabs while it runs; reloading or closing the tab ends it, and pressing the button again continues with the remaining likes.

## Unsend messages in one conversation

Open a one-to-one chat (`instagram.com/direct/t/…`) and use the buttons in its header; no username is needed. **Mesajları ve tepkileri kaldır** (Unsend all and remove reactions) asks for a second click before starting. **Yalnızca tepkileri kaldır** (Remove reactions only) keeps your messages and starts immediately. The job runs in the same tab, without opening a work window, and the header shows progress and a stop button. You can switch to another browser tab while it runs; return to the chat at the end for the final check that no older messages remain. Keep the chat open: switching to another chat, reloading, or closing the tab stops the job. The buttons do not appear in group chats.

You can also start by username, which uses a separate work window:

In **Messages**, enter the other person's Instagram username. Follow Studio opens Instagram's Messages inbox, selects **New message**, searches for the exact username, selects that one recipient, and presses **Chat** to open the conversation. **Unsend messages and remove reactions** unsends messages you sent for everyone and removes reactions you added to the other person's messages. The reaction option is selected by default. Clear it to unsend messages only, or select **Remove reactions only** to keep the messages. **Check chat** looks for the selected action without changing the conversation. Follow Studio verifies the recipient before making changes. Unsent messages cannot be restored.

When the main browser window is wide enough, Follow Studio places the Instagram work window beside it. Keep the work window visible while the job runs. You can switch tabs in the main window, check progress, or select **Durdur** (Stop) from another Instagram tab. Select **Çalışma penceresini göster** (Show work window) if the window is covered. Follow Studio restores the main window at the end if you have not moved or resized it. If Instagram restricts the action or the last unsend cannot be confirmed, the job stops. The extension stores the conversation identifier and progress locally.

## Need help?

| What you see | What to try |
| --- | --- |
| **“Manifest file is missing”** during installation | The wrong folder was selected. Open the extracted folders until you see `manifest.json`, then select the folder containing it. If you downloaded the entire GitHub repository instead, select its **extension** folder. |
| **No Load unpacked button** | Turn on **Developer mode** on the browser's extensions page. |
| **No Follow Studio tools icon on Instagram** | Check that the extension is enabled, open **www.instagram.com**, and reload the page. |
| **The ZIP will not load / JSON files not found** | Choose your **Instagram data ZIP**, not the extension ZIP. Request the export in **JSON**, with both followers and following included. |
| **Someone who follows me appears in the list** | The archive may be outdated or incomplete. Stop, review the account on Instagram, and request a fresh **All time** export. The extension cannot confirm live follower status. |
| **The follow queue stopped at its session limit** | Remaining profiles are saved. Review the queue and restart manually; it does not automatically continue after this limit. |
| **Relationship history shows no changes** | The first snapshot is only a baseline. Import a newer complete archive for comparison. |
| **The main list is empty** | There may be no unmatched accounts in that ZIP, or the candidates may already be protected, removed, processed, or in the unavailable section. |
| **My old protected accounts are missing after switching from Monkey** | The two versions have separate storage. Protect those accounts again before starting in the extension. |
| **I want to clear the current list** | Click **Liste hafızasını sıfırla**. It clears the main list and run summary, while keeping protected and unavailable accounts. |

Still stuck? [Open an issue](https://github.com/kakcil/instagram-follow-studio/issues). Describe what happened and include the extension version. Do not attach your personal export, login information, or screenshots containing real account names.

## Updating

There are no automatic store updates for this version.

1. Stop any running queue.
2. Download and extract the latest extension ZIP.
3. Replace the files **inside the same folder you originally installed** with the new files. Keep the folder in the same location.
4. Open `chrome://extensions` or `brave://extensions` and click the **Reload** icon on the Follow Studio card.
5. Reload Instagram.

Avoid removing and reinstalling the extension when updating: removal can delete its saved data.

## Your data stays on your computer

| Data | Where it goes |
| --- | --- |
| Your Instagram ZIP | Read locally in your browser; not sent to a Follow Studio server |
| Parsed lists, ZIP filename, protected/unavailable accounts, follow queue, settings, outcomes, logs, and dated relationship snapshots | Saved in the extension's local storage; not Chrome Sync |
| Follow and unfollow actions | Use Instagram through your existing signed-in session |
| Profile photos | Use photo URLs already loaded by Instagram during normal browsing; matching URLs are cached locally for the signed-in account |

Follow Studio has no analytics server, AI service, or API key requirement. It requests **www.instagram.com** access plus **storage**, **alarms** (queue scheduling), **cookies** (the Instagram account ID used to bind work to the signed-in account), and **power** (keeping the system awake during the follow queue). It does not need your password. The repository and guide contain no personal exports or real Instagram account lists. To remove all saved extension data, uninstall the extension.

Follow Studio is independent of Instagram and Meta. It uses visible page controls, so changes to Instagram's interface can affect it.

<details>
<summary><strong>Optional: use the old Violentmonkey version</strong></summary>

If you prefer a userscript, install Violentmonkey and open the [userscript installation link](https://raw.githubusercontent.com/kakcil/instagram-follow-studio/main/instagram-follow-studio.user.js). Confirm the installation in Violentmonkey and reload Instagram. If the link displays source code, download the file and import it into Violentmonkey.

Run either the userscript or the standalone extension, not both. Their saved data is separate.

</details>

<details>
<summary><strong>For developers — not needed to install or use the extension</strong></summary>

Node.js 22.13 or newer:

```sh
npm ci
npm run build
npm test
npm run check
npm run package
```

The shared UI and export parser are in `instagram-follow-studio.user.js`. The build adapter generates `extension/content.js`; edit the source or adapter rather than that generated file. `extension/background.js` manages worker ownership and rechecks archive eligibility and protection before unfollow clicks. `follow-queue.js` and `follow-content.js` manage the account-bound follow queue and panel tabs; `relationships.js` and `relationships-content.js` manage dated archive comparisons and display photos Instagram loads during normal browsing.

Tests use synthetic data and mocked browser APIs. They do not connect to real Instagram accounts or perform live follows or unfollows. The package command includes only the extension files in `dist/follow-studio-chrome.zip`.

</details>

---

[MIT License](LICENSE) · [Download](https://github.com/kakcil/instagram-follow-studio/releases/latest/download/follow-studio-chrome.zip) · [Report a problem](https://github.com/kakcil/instagram-follow-studio/issues)
