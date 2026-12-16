# Brandon's Nook

A homey corner of the internet: a sunlit pixel-art library office you walk into through a light-blue door.

- **index.html**: the door, then one wide room you pan through: the shelf, the flyer wall (with the tip box), the discussion board and the research desk.
- **blog.html**: posts, reactions and comments (`blog.html?p=post-name` opens one post).
- **write.html**: your private writing desk: sign in, write Markdown, publish, moderate comments.

It's plain HTML, CSS and JavaScript with no build step, so it runs on GitHub Pages or straight from your disk.

## Editing content

Almost everything lives in **`assets/content.js`**: books, flyers, résumé, research folders, courses, field notebooks, the reading list and the sample posts. Search it for `PLACEHOLDER` to find what I invented or couldn't fill in:

- `email` and `kofi`: your email address and Ko-fi page.
- Flyer details (club meeting time, what you're seeking), course terms, notebook dates.
- `readingList`: real papers that fit your projects, flagged `example: true` because I don't know which ones you've read. Remove the flag once an entry is accurate.

**Books.** Each book has a `status` (`wishlist`, `started`, `complete`, `sufficient`, `owned`, `reference`), colours, a `motif` for the cover picture, a spine `thick`ness and a `tall`ness. The covers are original pixel designs built from those colours. They aren't copies of the publishers' artwork, so the title and author lettering is what makes each one recognisable. To make a book look more like your copy, change its `color` and `accent` to match its cloth.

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

- Everything works by keyboard. Arrow keys pan the room, and Enter opens the door.
- Books, flyers and desk items are buttons with descriptive labels.
- With "reduce motion" turned on, every animation is off: the door, the book turns, dust motes and panning.
