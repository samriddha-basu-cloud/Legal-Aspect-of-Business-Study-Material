# Legal Aspects of Business: Study Material (T1140)

Study material for the **Legal Aspects of Business** course (Course code T1140, 2 credits, 30 hours) in the MBA programme at Symbiosis International (Deemed University). It is written for students specialising in **Operations**. Every unit links the law to procurement, production, logistics, quality and vendor management.

**Live site:** https://legal-aspects-of-business.vercel.app (hosted on Vercel; it redeploys automatically on every push to `main`).

The material is a static website that you can also open locally.

## Contents

| Page | Unit | Hours |
|---|---|---|
| `index.html` | Course home: syllabus map, books, how to use | — |
| `unit-1.html` | Introduction to Legal Systems & Concepts: maxims, Constitution, courts, ADR, sources, law making, civil vs common law, business & human rights, Labour Codes 2025 | 6 |
| `unit-2.html` | Indian Contract Act 1872: formation, essentials, performance, discharge, remedies, agency, partnership & LLP | 6 |
| `unit-3.html` | Sale of Goods Act 1930 | 1 |
| `unit-4.html` | Consumer Protection Act 2019 | 1 |
| `unit-5.html` | Negotiable Instruments Act 1881 | 1 |
| `unit-6.html` | MRTP & Competition Act 2002 | 2 |
| `unit-7.html` | Corporate Laws: Companies Act 2013 & IBC | 6 |
| `unit-8.html` | IT and IPR: TM, copyright, designs, patents, trade secrets, NDAs, IT Act, DPDP | 7 |
| `revision.html` | Quick revision, key numbers, case-law index, answer templates | — |
| `progress.html` | My Progress dashboard (study tracker) | — |
| `easy.html` | ✨ **Simple Notes**: the whole syllabus in plain language, with an everyday example for every concept, memory tricks and self-tests (one tab per unit) | — |

Each unit includes:

- detailed notes with section numbers;
- leading case law;
- **Operations lens** boxes;
- **Recent change** boxes (law current to November 2026);
- key takeaways;
- practice questions with model-answer outlines.

## Site features

- Three study tabs in the header: **Detailed Notes**, **Simple Notes** and **My Progress**.
- Responsive layout for phones, iPads (portrait and landscape) and desktops, with touch-friendly tap targets and safe-area support for notched phones.
- Full-text search (press `/`).
- Dark mode.
- **Progress tracker** (saved in your browser's local storage):
  - "Mark done" button on every section, with progress percentages per unit and overall;
  - active study time per unit and per day, study sessions, and a daily streak;
  - resume where you left off;
  - a **My Progress** dashboard (`progress.html`) with export and import backup, to move your progress between devices.
- A table of contents on each page.
- Mobile-friendly and print-friendly layout.

## Viewing

- **Online:** https://legal-aspects-of-business.vercel.app
- **Locally:** open `index.html` in any browser.
- **GitHub Pages:** go to **Settings → Pages → Build and deployment**. Choose **Source: Deploy from a branch**, branch `main`, folder `/ (root)`. The site will be at `https://<user>.github.io/Legal-Aspect-of-Business-Study-Material/`.

## Editing the content

The content lives in Markdown files under `src/`. To change a page, edit the Markdown and rebuild:

```bash
pip install markdown pymdown-extensions
python3 build.py
```

`build.py` renders `src/*.md` through `templates/page.html` into the root `.html` files. It also regenerates `assets/search-index.js`.

## Disclaimer

These notes are for academic study only and are not legal advice. Laws, rules and thresholds change often, so always check the current Bare Act on [India Code](https://www.indiacode.nic.in) and the latest notifications.
