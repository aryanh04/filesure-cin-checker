# CIN & LLPIN Checker

A plain-words checker for Indian company numbers, built for CAs, lawyers and
business owners. Paste a list of CINs and LLPINs, one per line, and for each
number you get:

- **Valid format / Invalid**, with the exact problem in plain words if invalid
- **Company or LLP**
- **Listed or unlisted**
- **State** of registration
- **Year** of incorporation
- **Company type** (private limited, public limited, one person company,
  Section 8, government company, and the rarer codes)

Extra detail, kept below the core answer: industry (NIC) meaning, a
part-by-part reading of the number, a FileSure company link for valid CINs,
and copy/download of results as CSV.

“Valid format” means the number is built correctly. It is not proof the
company or LLP exists or is active on MCA.

## How it works

No framework, no build step, no server. Three small files plus data:

- `index.html` — page structure and wording
- `styles.css` — layout, phone and laptop
- `decoder.js` — all checking logic, pure functions, no DOM, so Node tests
  can import it directly
- `app.js` — UI only: reads input, renders results, copy/download
- `nic-data.js` — NIC-2008 industry data (88 divisions, 238 groups,
  419 classes, 1,304 five-digit sub-classes)
- `test.js` — run `node test.js`

Nothing pasted into the page leaves the browser.

## Key decisions

- **Bulk first.** The real use is checking a list, so input is one number
  per line, capped at 200 per check with a clear message if more is pasted.
- **Exact errors, partial decode.** A wrong number still shows every part
  that could be read, plus exactly what is wrong. Never a blank page.
- **Messy input is cleaned.** Lowercase, extra spaces, missing LLPIN hyphen
  and trailing commas are handled, and the cleaned form is shown.
- **LLPIN honesty.** An LLPIN (AAA-1234) is only a serial number. It does
  not encode listed status, state, year or type, so the tool says that
  plainly instead of guessing.
- **Industry fallback.** Many CIN industry codes are not exact NIC-2008
  sub-classes (older CINs use older codes). The tool falls back
  sub-class → class → group → division and notes the level matched, instead
  of calling the whole CIN invalid. A division that does not exist at all
  is an error.
- **Old state codes.** Variant codes still seen on CINs (TS, UR, OD, CG,
  UK, UT) are accepted and labelled as variant codes.
- **Format, not existence.** Wording says “valid format” everywhere,
  because only MCA master data can prove a company exists or is active.

## Data source

Industry meanings: NIC-2008, National Statistics Office, MoSPI, Government
of India, via a public structured copy of the official NIC_2008 list.

## Run locally

Open `index.html` in a browser, or serve the folder with any static server.
Tests: `node test.js`.
