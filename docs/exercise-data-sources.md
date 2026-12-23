# Exercise data sources compared

Checked 23 Dec 2026 by downloading each dataset and testing it against 31 exercises a beginner plan needs (squat, press, pull, hinge, core and cardio patterns).

**Recommendation: RepDB free tier.** It isn't public domain, but it is free for commercial in-app use with a credit link. It is the only source here with full coverage and pictures under clear terms. Fallback: free-exercise-db, text only. **Decided 23 Dec 2026: RepDB free tier, with hand-picked YouTube videos.**

| | [RepDB free](https://github.com/RepDB/exercise-dataset) | [free-exercise-db](https://github.com/yuhonas/free-exercise-db) | [wger](https://wger.de/api/v2/exerciseinfo/) | [exercemus](https://github.com/exercemus/exercises) |
|---|---|---|---|---|
| Exercises | 708 | 897 | 988 | 872 |
| Licence | Own licence: free in apps, credit required, no redistribution as a dataset | Public domain (Unlicense) for the text only | Mostly CC-BY-SA, set per exercise: credit and share-alike | MIT code; exercises carry their own licences |
| Of our 31 exercises | **31** | 29 | 29 | 29 |
| Missing | None | Knee push-up, bird dog | Dumbbell bench press, incline push-up (by name) | Knee push-up, bird dog |
| Instructions (median) | 59 words, in steps | 104 words, in steps | 43 words; 10% have under 10 words | 105 words, in steps |
| Usable pictures | **100%** | **None safely**: 97% have photos, but the rights are unclear | 29% | None |
| Form tips | 100% | None | Not measured | None |
| Safety tags (knee, back, shoulder) | 56% carry at least one | None | None | None |
| Variation groups (useful for swaps) | 71% | None | Not measured | Not measured |

## What to know about each

**RepDB**
- Tips and variation groups suit our exercise guide and swaps. Its safety tags are too generous to rely on: 29 of our 31 exercises are tagged "knee safe", including lunges.
- Its texts and pictures are made with AI tools under human review, by its own account. A trainer still has to check what we use.
- The licence forbids republishing the data. Our GitHub repo is **public**, so the data must be loaded into Supabase without being committed, or the repo made private.
- Pictures can't be fed to generative AI. The preview animations can't be used at all.
- Needs a visible "Exercise data by RepDB (repdb.co)" link in the app.
- One small supplier: keep a copy of licence v1.0 with the version we download.

**free-exercise-db**
- The README says not to assume the photos are public domain. The project it is based on says its photos were scraped from the internet and advises against commercial use.
- The origin of the text isn't documented either, although it is released as public domain.

**wger**
- Active and community-run, but uneven: some entries are one line long.
- Share-alike terms would apply to adapted exercise text.

**exercemus**
- Merges wger and the project behind free-exercise-db, so it adds little. Last updated July 2025.

## Sources with video

| Source | Videos | Cost | Terms to know |
|---|---|---|---|
| [wger](https://wger.de/api/v2/video/) | 178 clips over 93 exercises; about 17 of our 31 (by name). Mostly gym machines, dumbbells and cables; no plank, push-up, bird dog, dead bug or cardio | Free | CC-BY-SA 4: credit the author, share changes under the same licence. Can be self-hosted. Clips are about 14 s and 8 MB, so they need compressing |
| [MuscleWiki API](https://api.musclewiki.com/pricing) | 7,700+ over 1,900+ exercises, front and side views, male and female models | From $10/month for 1,000 calls; $39.99 for 30,000 | Commercial use on paid plans. Streaming only, no stored copies, and each video request uses calls. Full terms page not read (access refused) |
| [RepDB Standard](https://repdb.co/pricing/) | Animations, not filmed video, for 551 exercises | $499 once | Files are kept; same characters as the free drawings |
| YouTube embeds | Hand-picked, any exercise | Free | [Official player only](https://developers.google.com/youtube/terms/developer-policies): can't charge for the video, download it, or block its ads. A creator can remove it |

Avoid the GIF collections on GitHub such as [exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset): the media belongs to Gym visual, not the repo.

**Chosen approach:** RepDB drawings for every exercise, plus a "watch a video" link to a hand-picked YouTube video for each of our ~40. Test MuscleWiki or film our own later if testers say drawings aren't enough.

## Limits of this check

- Coverage was matched by exercise name, so a source may hold a missing exercise under another name.
- Content was sampled, not reviewed exercise by exercise. No qualified trainer has checked it.
- This is a reading of the licences, not legal advice.

## Still ours to write, whichever we pick

"Why it's in your plan", common mistakes, "you should feel it in", and the final short cues for about 40 exercises, followed by a trainer's review.
