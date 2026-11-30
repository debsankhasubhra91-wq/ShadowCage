# Shadow Cage — Web Edition (GitHub Pages Ready)

Organized static web version of **Shadow Cage**, with every folder kept **under 90 files** so GitHub's browser uploader accepts each folder directly:
- `index.html`, `styles.css`, `.nojekyll`
- `js/` (`3` files)
- `assets/` (`cases.json`, `cases_data.js`)
  - `assets/images/` (`75` files)
  - `assets/audio_1/` (`88` files — ambience, SFX, intro, and case dictations 01–74)
  - `assets/audio_2/` (`75` files — character reactions 01–25)
  - `assets/audio_3/` (`75` files — character reactions 26–50)
  - `assets/audio_4/` (`72` files — character reactions 51–74)

## Upload Steps on GitHub Website
1. Drag `index.html`, `styles.css`, `.nojekyll`, `README.md`, and the **`js`** folder onto your repo's upload box → **Commit changes**.
2. Create `assets/` by opening **Add file → Create new file**, typing `assets/README.txt` (or uploading `cases.json` + `cases_data.js` into `assets/`), and commit.
3. Open the **`assets`** folder on GitHub, click **Add file → Upload files**, and drag **`images`**, **`audio_1`**, **`audio_2`**, **`audio_3`**, and **`audio_4`** one folder at a time (each is under 90 files!).
4. Enable **Settings → Pages → Deploy from branch (`main` / `/ (root)`)**.
