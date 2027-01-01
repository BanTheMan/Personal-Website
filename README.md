# Brandon's Nook

A homey corner of the internet for sharing what I'm building, studying and testing, through videos and blog posts. Drawn as a sunlit pixel-art library office.

- **index.html**: the homepage. A TV with a channel for each video, the newest blog posts on a board, research folders and project notebooks on a desk, and the books I'm studying.
- **room.html**: the same nook as one wide 3D room you pan through with the scroll wheel, arrow keys or swipes: the full bookshelf, the flyer wall (with the tip box), the discussion board and the research desk.
- **blog.html**: every post, with search and topics (`blog.html?q=…`, `blog.html?topic=…`). `blog.html?p=post-name` opens one post, with its reactions, comments and links to its copies on other sites.
- **write.html**: your writing desk: write and publish posts, put YouTube videos on the TV, repost, moderate comments. Linked in the homepage footer.

It's plain HTML, CSS and JavaScript with no build step, so it runs on GitHub Pages or straight from your disk. You can add it to your phone's Home Screen like an app.

## Editing content

Almost everything lives in **`assets/content.js`**: books, flyers, résumé, research folders, courses, field notebooks, the reading list and the sample posts. Search it for `PLACEHOLDER` to find what I invented or couldn't fill in:

- `email`, `kofi` and `youtube`: your email address, Ko-fi page and YouTube channel.
- `siteUrl` and `repostSites`: your site's address, and the sites you repost on.
- `videos`: three planned videos, not filmed yet. Publish a video on the same channel at `write.html` and it takes the plan's place.
- Flyer details (club meeting time, what you're seeking), course terms, notebook dates.
- `readingList`: real papers that fit your projects, flagged `example: true` because I don't know which ones you've read. Remove the flag once an entry is accurate.

**Videos (the TV).** Add them at `write.html` (see below). `videos` in `content.js` holds the plans shown as "Not filmed yet", with links to their post, notebook or folder. You can also put a video there by hand: paste its id (the part after `watch?v=`) into `youtube`. Nothing loads from the YouTube player until a visitor presses play. Set `youtube` near the top of the file to your channel's address to show a channel link in the footer.

**Homepage greeting.** Edit `hello`.

**Books.** Each book has a `status` (`wishlist`, `started`, `complete`, `sufficient`, `owned`, `reference`), a `shelf` (`math` or `ml`), `pages`, a `size` in inches and a `binding`. Those set its real proportions: thickness comes from page count, and hardcovers get rounded spines. Status shows three ways:

- printed as a stamp on the front cover
- as a four-cell reading bar on the spine
- as a ribbon bookmark for `started`, coloured sticky tabs for `reference`, and a faded ghost copy for `wishlist`

The covers are original pixel designs built from `color`, `accent` and a `motif`. They aren't copies of the publishers' artwork. To make a book look more like your copy, set `color` and `accent` to match its cloth. The page counts and sizes I filled in are approximate.

**Papers behind a project.** Add a paper once to `readingList` with an `id`, then list that id in a folder's or notebook's `reads: [...]`. It shows up under "Papers behind this" on every project that cites it, and in the paper pile on the desk.

**Notebook media.** In a notebook entry, `media` accepts `{ type: "image", src: "assets/x.jpg", alt: "…" }`, `{ type: "video", src: "assets/x.mp4" }` or `{ type: "youtube", id: "…" }`. Put image and video files in `assets/`.

## Writing, publishing and reposting

Open `write.html`. Until the blog is connected it runs in practice mode: everything works, but what you publish is only visible in your own browser, and pictures can't be uploaded.

1. **Write.** Use the toolbar, or type Markdown. Paste or drop a picture and it uploads. A YouTube link on its own line becomes a player. What you type is kept in your browser until you save.
2. **Publish.** One button. The post goes to the top of the homepage and the blog straight away.
3. **Repost.** After publishing, each site in `repostSites` (in `assets/content.js`) gets a row: copy the post in the format that site takes, open the site, paste. Once the copy is up, paste its link into the same row, and your post shows "Also posted on…". Links to any other site go in "Other".

**Videos.** Upload to YouTube as usual, then click **+ New video**, paste the link, pick a TV channel (or type a new one) and publish. The newest video is on screen when the homepage opens, and each channel button shows that channel's newest video with the others listed under it. Choose the blog post that goes with it and the two link to each other. "Copy text for the YouTube description" gives you a blurb with links back to your site. YouTube fills in the title when it can; otherwise type it.

**Math and code.** Write LaTeX between dollar signs: `$x^2$` in a sentence, `$$ … $$` on its own lines for a full equation. Prices like "$5 to $10" stay as text; if something turns into math by mistake, type `\$`. Code blocks get colours when the opening line names the language, such as ` ```python ` (also c, cpp, java, r, sql, bash, and `cuda`). On other sites, "Copy for DEV" converts the math to DEV's format. Medium and Substack get the LaTeX as you typed it, so use their own equation tools there.

**Link previews.** The address to share is `…/p/post-name/`. It opens the same post, but carries its title, summary and a picture for LinkedIn, chat apps and search engines. GitHub makes it for you within about half an hour of publishing, and the writing desk says when it's ready. To hurry it: **Actions → Link previews → Run workflow**. The link works before then too; it just previews as the blog in general. The `p/` folder and `sitemap.xml` are made by `scripts/previews.mjs`, so don't edit them by hand. GitHub switches scheduled jobs off after 60 days without any activity in the repository; if previews stop, turn the job back on from the same Actions page.

**Visitors.** The writing desk shows how many visits the site, each page and each post got, and how often videos were played on the TV. Each browser counts once a day per page. Nothing about the visitor is stored, and you aren't counted where you're signed in. The totals are a guide, not proof: someone determined could inflate them, because stopping that would mean recording who visits. Videos you put in `content.js` by hand aren't counted; ones added at the writing desk are.

Copies carry a link back to the original, built from `siteUrl` in `assets/content.js`. When you're signed in, the blog pages show **+ New post** and **Edit this post**.

## Going live

Do these in order. It takes about 20 minutes, once.

### 1. Put the site online (GitHub Pages)

1. GitHub Pages is free for public repositories. For a private one you need a paid plan such as GitHub Pro. To make this one public: **Settings → General**, scroll to **Danger Zone**, **Change visibility**. Everyone can then see the code and its history. The site itself is public either way.
2. Go to **Settings → Pages**. Under **Build and deployment**, set **Source** to **Deploy from a branch**, choose branch `main` and folder `/ (root)`, and click **Save**.
3. After a few minutes the site is at `https://bantheman.github.io/Personal-Website/`. It updates by itself whenever `main` changes.

### 2. Connect the database (Supabase)

Until this is done, the site shows sample posts, and anything published, reacted or commented only saves in that person's own browser.

1. Create a free project at [supabase.com](https://supabase.com). Save the database password somewhere safe; the site never needs it.
2. Open **SQL Editor**, start a new query, paste all of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. If it warns about a destructive operation, that's the file's `drop policy if exists` lines, which only replace its own rules. (Ran an older version already? Run only the part from "TOPICS, REPOSTS AND PICTURES" down.)
3. Click **Connect** at the top of the project. Copy the **project URL** and the **publishable key** (starts with `sb_publishable_`) into [`assets/config.js`](assets/config.js) on `main`. The publishable key is meant to be public: the database rules protect your posts. Never use a secret key here.
4. Under **Authentication → Users**, add a user with your email and a strong password, and confirm it automatically. That's your sign-in for the writing desk.
5. Open `write.html` on the live site and sign in. It shows one line of SQL with your user id. Run it in the SQL Editor to make yourself the admin, then refresh.
6. In the [sign-in settings](https://supabase.com/dashboard/project/_/auth/providers), turn **off** "Allow new users to sign up", so nobody else can create an account.

Supabase pauses free projects after about a week with very little activity, and emails you first. Posts and videos won't load while it's paused. Resume it from the dashboard; nothing is lost.

### 3. Put it on your phone, with notifications

**The icon.** On an iPhone, open the site in Safari, tap **Share**, then **Add to Home Screen**. If you see **Open as Web App**, leave it on. This works as soon as step 1 is done. The icon is `assets/icons/`, and the name comes from `manifest.webmanifest`.

**Notifications** for new comments, reactions and Ko-fi tips need step 2 first, then:

1. If you ran `schema.sql` before it had a "PHONE NOTIFICATIONS" part, run that part now, down to the end of the file.
2. In Supabase, open [Edge Functions](https://supabase.com/dashboard/project/_/functions), click **Deploy a new function**, then **Via Editor**. Name it exactly `notify`, replace the sample code with all of [`supabase/functions/notify/index.ts`](supabase/functions/notify/index.ts), and deploy.
3. In that function's settings, turn **off** "Verify JWT with legacy secret" and save. Ko-fi can't sign in, so the function checks callers itself. Updating the function later can turn this back on, so check it again if you do.
4. On your phone, open the site **from the Home Screen icon**, go to **Writing desk** at the bottom of the page and sign in. Tap **Notifications**, **Turn on notifications**, then **Send a test**. (The app has its own sign-in, separate from Safari's. You only do it once.)
5. For tips, set `kofi` in `assets/content.js` to your page, then follow the Ko-fi steps in the same panel.

Turn each kind on or off per device in that panel. Your own comments and reactions don't notify you while you're signed in. After 5 comments in a minute, a second reaction on a post within 10 minutes, or 10 reactions across the blog in that time, the rest are saved without a notification.

### 4. Visitor counts

On a new database, `schema.sql` already includes them. If you ran it before it had a "VISITOR COUNTS" part, run that part now, down to the end of the file.

### What visitors can and can't do

Enforced by the database, and tested:

- They can read published posts and videos, comment on posts, and leave each reaction once per browser.
- They can't see drafts, edit or delete anything, add videos, upload pictures, or make themselves admin.
- They can add one to a page's visitor count, but can't see the counts.
- Hidden comments disappear for everyone except you.
- A post can take at most 20 new comments a minute, to slow down floods.

## Accessibility

- Everything works by keyboard. In the room, the ← → keys pan.
- Books, flyers and desk items are buttons with descriptive labels.
- With "reduce motion" turned on, every animation is off: the book turns, dust motes and smooth panning.
