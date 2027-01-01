/* ==========================================================================
   BRANDON'S NOOK: EVERYTHING YOU'LL WANT TO EDIT LIVES IN THIS FILE
   --------------------------------------------------------------------------
   Change text here, save, refresh. Nothing needs building.
   Search for "PLACEHOLDER" to find the bits I invented or couldn't fill in.
   Blog posts do NOT live here once Supabase is connected: write those at
   write.html. The `demoPosts` at the bottom only show until then.
   ========================================================================== */
window.NOOK = {
  owner: "Brandon Gomes",

  // PLACEHOLDER: type your email address here (my tooling wasn't allowed to write it).
  email: "you@example.com",
  linkedin: "https://www.linkedin.com/in/brandon-gomes-mu",
  github: "https://github.com/BanTheMan",

  // PLACEHOLDER: paste your Ko-fi page, e.g. "https://ko-fi.com/yourname"
  kofi: "https://ko-fi.com/",

  // Your channel's address, e.g. "https://www.youtube.com/@yourname". While it's
  // empty, the site simply doesn't show a channel link.
  youtube: "",

  // The site's public address. Used for the "originally posted at" link when you
  // repost something, so it has to be the address visitors use.
  siteUrl: "https://bantheman.github.io/Personal-Website/",

  // Where the site's code lives. The writing desk links there to make link previews right away.
  repo: "https://github.com/BanTheMan/Personal-Website",

  /* ------------------------------------------------------------------------
     SITES YOU REPOST ON: each one gets a row at the writing desk (write.html)
     after you publish. Add, remove or reorder freely.
     host:  the site's address, used to recognise links you paste in
     copy:  what the copy button puts on your clipboard
              "formatted"  the whole post with its formatting, for rich editors
              "dev"        Markdown with DEV's settings block (title, tags, original link)
              "markdown"   plain Markdown
              "link"       the title and a link back to the post
     open:  the page to paste it into. {url} becomes the post's address.
     tip:   a reminder shown next to the buttons
     PLACEHOLDER: keep the ones you use.
     ------------------------------------------------------------------------ */
  repostSites: [
    { name: "Medium", host: "medium.com", copy: "formatted", open: "https://medium.com/new-story", tip: "In More settings, under Advanced Settings, tick “originally published elsewhere” and paste the original link." },
    { name: "DEV", host: "dev.to", copy: "dev", open: "https://dev.to/new", tip: "Arrives as a draft with the original link and topics filled in. Needs DEV's basic Markdown editor." },
    { name: "Substack", host: "substack.com", copy: "formatted", open: "https://substack.com/home", tip: "Start a new post and paste." },
    { name: "LinkedIn", host: "linkedin.com", copy: "link", open: "https://www.linkedin.com/sharing/share-offsite/?url={url}", tip: "Opens a share box with the link in it." }
  ],

  /* ------------------------------------------------------------------------
     THE HOMEPAGE
     ------------------------------------------------------------------------ */
  hello: {
    title: "Come see what I'm working on",
    intro: "I'm Brandon. I study computer science and math at Mizzou, and I film and write up the experiments as they happen, including the parts that don't work."
  },

  /* THE TV. The easy way to add a video is the writing desk (write.html): paste
     its YouTube link, pick a channel, publish. Those come first on the TV, and
     take over a "Not filmed yet" entry below when they use the same channel.
     Entries here are plans and extras:
     youtube:  the video's id, the part after "watch?v=". While it's empty the
               TV says "Not filmed yet" and points to the notebook instead.
     channel:  a short name for the button
     art:      optional picture for the screen (128x80 pixel art looks best).
               Leave it out and the video's own YouTube thumbnail is used.
     post:     optional slug of the blog post that goes with it
     notebook / folder: optional title of the notebook or research folder
               behind it, exactly as written further down in this file
     PLACEHOLDER: these three are suggestions based on your projects. */
  videos: [
    { channel: "Cluster", title: "Building a cluster out of e-waste", youtube: "", art: "assets/tv/cluster.png", alt: "Four old desktop towers wired to one network switch",
      text: "Four salvaged desktops, one cheap switch, and a mix of CUDA and ROCm. Scheduling is the easy part. Networking is the hard part.", post: "e-waste-cluster", notebook: "Garage cluster" },
    { channel: "Game AI", title: "Teaching a game opponent to keep learning", youtube: "", art: "assets/tv/rl.png", alt: "Two robots facing off on a platform at sunset",
      text: "My capstone: can it learn from new players without forgetting how to beat the old ones?", folder: "Continual learning for SAC opponents" },
    { channel: "EEG", title: "Turning brain waves into pictures", youtube: "", art: "assets/tv/eeg.png", alt: "Brain wave traces turning into a picture of a tree",
      text: "A vision transformer reads EEG recordings and steers Stable Diffusion toward what someone was looking at.", notebook: "EEG → images" }
  ],

  /* ------------------------------------------------------------------------
     THE SHELF
     status:  wishlist | started | complete | sufficient | owned | reference
              It's printed on each cover, and shown on the spine as a little
              reading-progress bar (plus a ribbon bookmark for "started" and
              sticky tabs for "reference"). Wishlist books are faded ghosts.
     shelf:   "math" (top shelf) or "ml" (bottom shelf)
     pages, size [height, width] in inches, binding "hard" | "soft":
              these set each book's real proportions. PLACEHOLDER: mine are
              approximate, from memory; check them against your copies.
     color/accent: the book's cloth and trim. These are my own picks, not the
              real covers: change them to match your copies if you like.
     motif:   the pixel picture on the cover. One of: net bell spark epsilon hex
              network chip bubble table palette lock dice matrix basis field
              lattice robot controller
     spine:   optional shorter title for the spine.
     ------------------------------------------------------------------------ */
  books: [
    // ---- top shelf: mathematics & theory
    { shelf: "math", title: "Understanding Analysis", author: "Stephen Abbott", status: "complete", pages: 312, size: [9.25, 6.1], binding: "hard", color: "#3e6b48", accent: "#f3e6c4", motif: "epsilon" },
    { shelf: "math", title: "Abstract Algebra", author: "Thomas W. Judson", status: "sufficient", pages: 440, size: [9.25, 7.5], binding: "soft", color: "#4b3a6b", accent: "#e8c3f0", motif: "hex" },
    { shelf: "math", title: "Advanced Linear Algebra (3rd ed.)", spine: "Advanced Linear Algebra", author: "Steven Roman", status: "owned", pages: 525, size: [9.25, 6.1], binding: "hard", color: "#3b5a8a", accent: "#ffe8a3", motif: "basis" },
    { shelf: "math", title: "Numerical Linear Algebra", author: "Lloyd N. Trefethen & David Bau III", status: "owned", pages: 373, size: [10, 7], binding: "soft", color: "#8a5a2b", accent: "#f6e3bf", motif: "matrix" },
    { shelf: "math", title: "Vector Calculus, Linear Algebra, and Differential Forms", spine: "Vector Calculus, Linear Algebra & Forms", author: "John H. Hubbard & Barbara Burke Hubbard", status: "owned", pages: 818, size: [10, 7], binding: "hard", color: "#6b2f4b", accent: "#ffd1dc", motif: "field" },
    { shelf: "math", title: "All of Statistics", author: "Larry Wasserman", status: "owned", pages: 442, size: [9.25, 6.1], binding: "hard", color: "#d9c27a", accent: "#3b2f1e", motif: "dice", ink: "dark" },
    { shelf: "math", title: "Convex Optimization", author: "Stephen Boyd & Lieven Vandenberghe", status: "wishlist", pages: 730, size: [10, 7], binding: "hard", color: "#e3d3a8", accent: "#7a3b2a", motif: "basis", ink: "dark" },
    { shelf: "math", title: "Numerical Optimization (2nd ed.)", spine: "Numerical Optimization", author: "Jorge Nocedal & Stephen J. Wright", status: "wishlist", pages: 664, size: [9.25, 6.1], binding: "hard", color: "#4a5a2a", accent: "#f1e7b6", motif: "bell" },
    { shelf: "math", title: "Understanding Machine Learning: From Theory to Algorithms", spine: "Understanding Machine Learning", author: "Shai Shalev-Shwartz & Shai Ben-David", status: "wishlist", pages: 410, size: [10, 7], binding: "hard", color: "#264653", accent: "#e9c46a", motif: "net" },
    { shelf: "math", title: "Formal Concept Analysis", author: "Bernhard Ganter & Rudolf Wille", status: "owned", pages: 284, size: [9.25, 6.1], binding: "soft", color: "#c7d3c0", accent: "#2f4a3a", motif: "lattice", ink: "dark" },
    // ---- bottom shelf: machine learning & systems
    { shelf: "ml", title: "Understanding Deep Learning", author: "Simon J.D. Prince", status: "complete", pages: 541, size: [10, 8], binding: "hard", color: "#2f4f6f", accent: "#f2c14e", motif: "net" },
    { shelf: "ml", title: "Probabilistic Machine Learning: An Introduction", spine: "Probabilistic Machine Learning: An Introduction", author: "Kevin P. Murphy", status: "started", pages: 864, size: [9.5, 8], binding: "hard", color: "#7a2e3a", accent: "#f4d8a8", motif: "bell" },
    { shelf: "ml", title: "Probabilistic Machine Learning: Advanced Topics", spine: "Probabilistic Machine Learning: Advanced Topics", author: "Kevin P. Murphy", status: "wishlist", pages: 1360, size: [9.5, 8], binding: "hard", color: "#5c2230", accent: "#f4d8a8", motif: "bell" },
    { shelf: "ml", title: "Generative Deep Learning", author: "David Foster", status: "complete", pages: 456, size: [9.19, 7], binding: "soft", color: "#2b2440", accent: "#ff9bb3", motif: "palette" },
    { shelf: "ml", title: "Build a Large Language Model (From Scratch)", spine: "Build a Large Language Model", author: "Sebastian Raschka", status: "complete", pages: 368, size: [9.25, 7.38], binding: "soft", color: "#c9643b", accent: "#fff1d6", motif: "bubble" },
    { shelf: "ml", title: "Deep Reinforcement Learning Hands-On (2nd ed.)", spine: "Deep RL Hands-On", author: "Maxim Lapan", status: "reference", pages: 826, size: [9.25, 7.5], binding: "soft", color: "#24343f", accent: "#ffb454", motif: "robot" },
    { shelf: "ml", title: "AI for Games (3rd ed.)", spine: "AI for Games", author: "Ian Millington", status: "reference", pages: 620, size: [10, 7], binding: "soft", color: "#356b3a", accent: "#ffe066", motif: "controller" },
    { shelf: "ml", title: "Practical Python Data Wrangling and Data Quality", spine: "Data Wrangling & Data Quality", author: "Susan E. McGregor", status: "complete", pages: 416, size: [9.19, 7], binding: "soft", color: "#f0e3c2", accent: "#3a6f8f", motif: "table", ink: "dark" },
    { shelf: "ml", title: "Spark: The Definitive Guide", spine: "Spark: The Definitive Guide", author: "Bill Chambers & Matei Zaharia", status: "started", pages: 600, size: [9.19, 7], binding: "soft", color: "#e8d6b0", accent: "#c4572f", motif: "spark", ink: "dark" },
    { shelf: "ml", title: "High Performance Computing", author: "Thomas Sterling, Maciej Brodowicz & Matthew Anderson", status: "complete", pages: 718, size: [9.25, 7.5], binding: "soft", color: "#1f2a38", accent: "#7fd1ff", motif: "chip" },
    { shelf: "ml", title: "Computer Networks: A Systems Approach (6th ed.)", spine: "Computer Networks", author: "Larry Peterson & Bruce Davie", status: "sufficient", pages: 800, size: [9.25, 7.5], binding: "soft", color: "#2d5d62", accent: "#bfe6dc", motif: "network" },
    { shelf: "ml", title: "Computer Security: A Hands-on Approach (3rd ed.)", spine: "Computer Security", author: "Wenliang Du", status: "sufficient", pages: 784, size: [10, 7], binding: "soft", color: "#5a1f1f", accent: "#e9c46a", motif: "lock" }
  ],

  /* ------------------------------------------------------------------------
     THE FLYER WALL
     kind: "resume" opens your résumé (from `resume` below)
           "link"   opens href
           "note"   opens a little sheet with `body` (paragraphs)
     paper: cream | white | yellow | blue | pink    pin: red | blue | green | brass
     ------------------------------------------------------------------------ */
  flyers: [
    { kind: "resume", headline: "Résumé", sub: "Brandon Gomes", blurb: "CS + Math @ Mizzou. Three ML internships. Click to read the whole thing.", paper: "white", pin: "red" },
    // PLACEHOLDER: real meeting time/place and link
    { kind: "note", headline: "Claude Builder Club", sub: "Mizzou chapter", blurb: "Build nights, demos, and people who ship things. All majors welcome.", paper: "yellow", pin: "blue",
      body: ["I founded the Claude Builder Club at Mizzou: a place to build real projects with AI tools, show them off, and learn from each other.", "Meeting time and place: PLACEHOLDER. Come by with an idea, or just come by."] },
    // PLACEHOLDER: point this at the real repo once it's public
    { kind: "link", headline: "The garage cluster", sub: "build log + code", blurb: "Four salvaged desktops, one scheduler. Parts list and setup notes.", href: "https://github.com/BanTheMan", paper: "blue", pin: "green" },
    // PLACEHOLDER: confirm what you're actually looking for
    { kind: "note", headline: "Seeking: Summer 2027", sub: "research / ML engineering", blurb: "Representation learning, RL, HPC. Tear a tab.", paper: "pink", pin: "brass", tabs: true,
      body: ["I'm looking for summer 2027 research or ML engineering roles, ideally where the math matters: representation learning, reinforcement learning, or making training fast on real hardware.", "The quickest way to reach me is email (on my résumé flyer) or LinkedIn."] }
  ],

  /* ------------------------------------------------------------------------
     RÉSUMÉ (shown when someone clicks the résumé flyer)
     pdf: optional link to a PDF copy, e.g. "assets/brandon-gomes-resume.pdf"
     ------------------------------------------------------------------------ */
  resume: {
    pdf: "",
    education: [
      { what: "BS Computer Science & BS Mathematics", where: "University of Missouri · Columbia, MO", when: "Expected Spring 2027", note: "GPA 3.635 & 3.500" },
      { what: "MS Computer Science (accelerated)", where: "University of Missouri · Columbia, MO", when: "Expected Spring 2028", note: "" },
      { what: "AS in General STEM", where: "St. Louis Community College · Ferguson, MO", when: "Spring 2024", note: "GPA 3.950" }
    ],
    experience: [
      { role: "Intern", org: "Mastercard", where: "O'Fallon, MO", when: "June – Aug 2026", points: [
        "Developed a novel multi-stage fraud-detection pipeline combining autoencoder representation learning with clustering-driven latent-space refinement (patent pending).",
        "Built and optimized distributed GPU training pipelines on Databricks to speed up experimentation.",
        "Turned academic and industry research into model architecture, evaluation and redesign decisions, and presented results to internal research groups."] },
      { role: "Intern", org: "TREKK Design Group", where: "St. Louis, MO", when: "May – Aug 2025", points: [
        "Built an end-to-end computer-vision MVP that detects subsurface utilities in non-invasive geophysical survey data.",
        "Designed a GPU-accelerated Faster R-CNN training pipeline on open-source and hand-collected field data.",
        "Worked across disciplines and shared findings with stakeholders."] },
      { role: "Intern", org: "Remcam Search Engines", where: "St. Louis, MO", when: "Sept 2023 – May 2024", points: [
        "Worked on NLP projects with NLTK, spaCy and Hugging Face.",
        "Contributed to a vector search application over ICD-10 for medical coding.",
        "Taught NLP and ML libraries through example projects in a GitHub educational series."] }
    ],
    projects: [
      "AGI Mizzou Hackathon: custom LLM architecture with vision-transformer embeddings and adversarial training for ARC-AGI-2, on AWS HPC.",
      "Capstone (current): couch-play PvP 3D game with SAC deep-RL agents; researching continual learning; parallel computation written by hand.",
      "Beowulf cluster: salvaged desktops networked into a small HPC cluster with SLURM, OpenMP and MPI.",
      "EEG visual reconstruction: ViT that maps EEG into a pretrained Stable Diffusion UNet with LoRA.",
      "Personal library connecting differential geometry, linear algebra and statistics texts to deep learning."
    ],
    skills: [
      ["AI / ML", "PyTorch, TensorFlow, scikit-learn, Hugging Face, spaCy, NLTK, LLMs"],
      ["Programming", "Python, C, Java, Assembly, R"],
      ["Data", "SQL, Pandas, NumPy, Matplotlib"],
      ["Infrastructure", "Databricks, Docker, Azure ML, AWS, CloudLab, Fabric, OpenStack"],
      ["HPC", "SLURM, OpenMP, MPI, CUDA, ROCm"],
      ["Math", "Real Analysis, Abstract Algebra, Statistical Inference, Linear Algebra, Calculus"]
    ],
    activities: "Claude Builder Club (Founder & President, VP) · SHPE (VP, Treasurer) · AI Strategies & Ethics Committee · Mizzou Computing Association"
  },

  /* ------------------------------------------------------------------------
     THE RESEARCH TABLE
     folders   = ongoing research        (PLACEHOLDER: details are my guesses)
     courses   = courses you want people to know you took (PLACEHOLDER: terms & notes)
     notebooks = proof of projects: entries with text, media and links
     reads: ["paper-id", ...] on a folder or notebook lists the papers behind it
            (ids come from the `readingList` below)
       media items: { type: "image", src: "assets/photo.jpg", alt: "..." }
                    { type: "video", src: "assets/demo.mp4" }      (mp4 or webm)
                    { type: "youtube", id: "VIDEO_ID" }
     ------------------------------------------------------------------------ */
  folders: [
    { title: "Continual learning for SAC opponents", tab: "RL", status: "ongoing · capstone",
      summary: "Can a game opponent keep learning from new players without forgetting how to beat the old ones?",
      notes: ["Comparing reward shaping, synaptic-plasticity-style regularizers and prioritized replay for Soft Actor-Critic agents.", "Parallel rollouts are written by hand rather than through a framework, so I can see exactly where the time goes."],
      questions: ["How much forgetting is acceptable before players notice?", "Does prioritized replay help or just move the forgetting around?"],
      links: [], reads: ["sac", "ewc", "per"] },
    { title: "The geometry of learned representations", tab: "GEO", status: "ongoing · personal",
      summary: "Small experiments, designed and run with frontier agents, on what learned representations look like and why.",
      notes: ["Probing CV and language models for structure in their latent spaces.", "Reading geometric deep learning alongside differential forms."],
      questions: ["Which symmetries do models learn without being told?"],
      links: [] },
    { title: "Textbook → deep learning map", tab: "LIB", status: "ongoing · reading",
      summary: "A personal library that links chapters of math texts to the deep-learning ideas they unlock.",
      notes: ["Every book on the shelf gets mapped: which theorem shows up in which model, and where."],
      questions: [],
      links: [] }
  ],
  courses: [
    { title: "Real Analysis", where: "University of Missouri", when: "PLACEHOLDER term", note: "Where I learned to distrust 'obviously'." },
    { title: "Abstract Algebra", where: "University of Missouri", when: "PLACEHOLDER term", note: "Groups, rings, and the start of my interest in symmetry in ML." },
    { title: "Statistical Inference", where: "University of Missouri", when: "PLACEHOLDER term", note: "The reason I ask for confidence intervals on benchmark numbers." },
    { title: "Linear Algebra", where: "University of Missouri", when: "PLACEHOLDER term", note: "Load-bearing for everything else on this table." }
  ],
  notebooks: [
    { title: "Garage cluster", cover: "#5a6b3a", reads: [], entries: [
      { date: "PLACEHOLDER date", text: "Pulled four desktops out of e-waste and got them talking over a cheap switch. One AMD GPU means ROCm alongside CUDA.", media: [], links: [] },
      { date: "PLACEHOLDER date", text: "SLURM schedules jobs across all four nodes; MPI syncs gradients, OpenMP keeps every core busy.", media: [], links: [{ label: "GitHub", href: "https://github.com/BanTheMan" }] } ] },
    { title: "EEG → images", cover: "#6b3a4f", reads: ["vit", "ldm", "lora"], entries: [
      { date: "PLACEHOLDER date", text: "A vision transformer turns EEG recordings into conditioning for a pretrained Stable Diffusion UNet, fine-tuned with LoRA, to reconstruct what a subject saw.", media: [], links: [] } ] },
    { title: "ARC-AGI-2 hackathon", cover: "#3a4f6b", reads: ["arc", "vit"], entries: [
      { date: "PLACEHOLDER date", text: "AGI Mizzou Hackathon: a custom LLM architecture with vision-transformer embeddings and adversarial training, trained on AWS HPC.", media: [], links: [] } ] },
    { title: "Radar pipe finder", cover: "#6b553a", reads: ["frcnn"], entries: [
      { date: "Summer 2025", text: "At TREKK: an end-to-end Faster R-CNN pipeline that finds buried utilities as hyperbolas in ground-penetrating radar scans.", media: [], links: [] } ] }
  ],

  /* ------------------------------------------------------------------------
     READING LIST: papers you've read, cited from folders and notebooks by id.
     They also appear together in the "paper pile" on the research table.
     note: one line on why it mattered to you.
     PLACEHOLDER: these are real, well-known papers that fit your projects, but
     I don't know which ones you've actually read. Each has `example: true`,
     which shows a small "example" tag on the site; delete that flag (or the
     whole entry) once it's accurate.
     ------------------------------------------------------------------------ */
  readingList: [
    { id: "sac", title: "Soft Actor-Critic: Off-Policy Maximum Entropy Deep Reinforcement Learning with a Stochastic Actor", authors: "Haarnoja, Zhou, Abbeel & Levine", year: 2018, venue: "ICML", url: "https://arxiv.org/abs/1801.01290", note: "The algorithm my capstone opponents run on.", example: true },
    { id: "ewc", title: "Overcoming catastrophic forgetting in neural networks", authors: "Kirkpatrick et al.", year: 2017, venue: "PNAS", url: "https://arxiv.org/abs/1612.00796", note: "Elastic weight consolidation: the synaptic-plasticity idea I'm testing.", example: true },
    { id: "per", title: "Prioritized Experience Replay", authors: "Schaul, Quan, Antonoglou & Silver", year: 2016, venue: "ICLR", url: "https://arxiv.org/abs/1511.05952", note: "Which memories get replayed, and how often.", example: true },
    { id: "vit", title: "An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale", authors: "Dosovitskiy et al.", year: 2021, venue: "ICLR", url: "https://arxiv.org/abs/2010.11929", note: "The backbone for both the EEG encoder and the ARC embeddings.", example: true },
    { id: "ldm", title: "High-Resolution Image Synthesis with Latent Diffusion Models", authors: "Rombach, Blattmann, Lorenz, Esser & Ommer", year: 2022, venue: "CVPR", url: "https://arxiv.org/abs/2112.10752", note: "The Stable Diffusion UNet I conditioned on EEG.", example: true },
    { id: "lora", title: "LoRA: Low-Rank Adaptation of Large Language Models", authors: "Hu et al.", year: 2022, venue: "ICLR", url: "https://arxiv.org/abs/2106.09685", note: "How I fine-tuned the UNet without retraining it.", example: true },
    { id: "frcnn", title: "Faster R-CNN: Towards Real-Time Object Detection with Region Proposal Networks", authors: "Ren, He, Girshick & Sun", year: 2015, venue: "NeurIPS", url: "https://arxiv.org/abs/1506.01497", note: "The detector behind the radar pipe finder.", example: true },
    { id: "arc", title: "On the Measure of Intelligence", authors: "François Chollet", year: 2019, venue: "arXiv", url: "https://arxiv.org/abs/1911.01547", note: "Where ARC comes from, and what it's trying to measure.", example: true }
  ],

  /* ------------------------------------------------------------------------
     SAMPLE POSTS: shown on the discussion board until Supabase is connected.
     color: yellow | pink | blue | green | orange
     ------------------------------------------------------------------------ */
  demoPosts: [
    { slug: "e-waste-cluster", title: "Why I built a cluster out of e-waste", topics: ["HPC", "Hardware"], color: "yellow", date: "2026-11-02",
      body: "*Sample post: write your real ones at write.html.*\n\nFour desktops, three different GPUs, one cheap switch. It is slower than a single modern card, and it taught me more about HPC than any lecture.\n\n## What I learned\n\n- Scheduling is the easy part. Networking is the hard part.\n- Mixed CUDA and ROCm is possible, and humbling.\n" },
    { slug: "ants-distributed", title: "Ants are a distributed system with no scheduler", topics: ["Systems", "Nature"], color: "green", date: "2026-10-14",
      body: "*Sample post: write your real ones at write.html.*\n\nA colony allocates work with no central plan: local signals, simple rules, and a lot of redundancy. Compare that with SLURM, which is very much a central plan.\n" },
    { slug: "analysis-ml-brain", title: "What real analysis did to my ML brain", topics: ["Math", "Machine learning"], color: "pink", date: "2026-09-20",
      body: "*Sample post: write your real ones at write.html.*\n\nAfter a semester of epsilons, I can't read 'the loss converges' without asking: in what sense, and how fast?\n" }
  ]
};
