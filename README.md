# Brandon's Nook

A homey corner of the internet for sharing what I'm building, studying and testing, through videos and blog posts. Drawn as a sunlit pixel-art library office.

- **index.html**: the homepage. A TV with a channel for each video, the newest blog posts on a board, research folders and project notebooks on a desk, and the books I'm studying.
- **room.html**: the same nook as one wide 3D room you pan through with the scroll wheel, arrow keys or swipes: the full bookshelf, the flyer wall (with the tip box), the discussion board and the research desk.
- **blog.html**: posts, reactions and comments (`blog.html?p=post-name` opens one post).
- **write.html**: your private writing desk: sign in, write Markdown, publish, moderate comments.

It's plain HTML, CSS and JavaScript with no build step, so it runs on GitHub Pages or straight from your disk.

## Editing content

Almost everything lives in **`assets/content.js`**: books, flyers, résumé, research folders, courses, field notebooks, the reading list and the sample posts. Search it for `PLACEHOLDER` to find what I invented or couldn't fill in:

- `email`, `kofi` and `youtube`: your email address, Ko-fi page and YouTube channel.
- `videos`: three suggested videos, not filmed yet.
- Flyer details (club meeting time, what you're seeking), course terms, notebook dates.
- `readingList`: real papers that fit your projects, flagged `example: true` because I don't know which ones you've read. Remove the flag once an entry is accurate.

**Videos (the TV).** Each entry in `videos` is a channel, newest first. Paste the video's id (the part after `watch?v=`) into `youtube` and the TV gets a play button; until then it says "Not filmed yet". `post`, `notebook` and `folder` link the video to its blog post and its notes. `art` is an optional picture for the screen; without it the YouTube thumbnail is used. Nothing loads from the YouTube player until a visitor presses play. Set `youtube` near the top of the file to your channel's address to show a channel link in the footer.

**Homepage greeting.** Edit `hello`.

**Books.** Each book has a `status` (`wishlist`, `started`, `complete`, `sufficient`, `owned`, `reference`), a `shelf` (`math` or `ml`), `pages`, a `size` in inches and a `binding`. Those set its real proportions: thickness comes from page count, and hardcovers get rounded spines. Status shows three ways:

- printed as a stamp on the front cover
- as a four-cell reading bar on the spine
- as a ribbon bookmark for `started`, coloured sticky tabs for `reference`, and a faded ghost copy for `wishlist`

The covers are original pixel designs built from `color`, `accent` and a `motif`. They aren't copies of the publishers' artwork. To make a book look more like your copy, set `color` and `accent` to match its cloth. The page counts and sizes I filled in are approximate.

**Papers behind a project.** Add a paper once to `readingList` with an `id`, then list that id in a folder's or notebook's `reads: [...]`. It shows up under "Papers behind this" on every project that cites it, and in the paper pile on the desk.

**Notebook media.** In a notebook entry, `media` accepts `{ type: "image", src: "assets/x.jpg", alt: "…" }`, `{ type: "video", src: "assets/x.mp4" }` or `{ type: "youtube", id: "…" }`. Put image and video files in `assets/`.

## Connecting the blog (Supabase, about 10 minutes)

Until this is done, the board shows the sample posts, and reactions and comments only save in the visitor's own browser.

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New query**, paste all of `supabase/schema.sql` and click **Run**.
3. Open **Project Settings → API**. Copy the **Project URL** and the **anon public** key into `assets/config.js`. The anon key is meant to be public: the database rules are what protect your posts.
4. Under **Authentication → Users**, click **Add user**. Enter your email and a strong password, and tick auto-confirm.
5. Open `write.html` and sign in. It will show you a line of SQL with your user id. Run it in the SQL Editor to make yourself an admin, then refresh.
6. Under **Authentication → Sign In / Providers**, turn **off** "Allow new users to sign up", so nobody else can create an account.

Then write posts at `write.html`. A published post becomes a sticky note on the board.

**What visitors can and can't do** (enforced by the database, and tested):

- They can read published posts, comment on them, and leave each reaction once per browser.
- They can't see drafts, edit or delete anything, or make themselves admin.
- Hidden comments disappear for everyone except you.
- A post can take at most 20 new comments a minute, to slow down floods.

## Publishing on GitHub Pages

In the repo, go to **Settings → Pages** and choose **Deploy from a branch**, with branch `main` and folder `/ (root)`. The site will be at `https://bantheman.github.io/Personal-Website/`.

## Accessibility

- Everything works by keyboard. In the room, the ← → keys pan.
- Books, flyers and desk items are buttons with descriptive labels.
- With "reduce motion" turned on, every animation is off: the book turns, dust motes and smooth panning.
